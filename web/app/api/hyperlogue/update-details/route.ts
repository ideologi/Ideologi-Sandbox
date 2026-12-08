import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { hyperlogues } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { revalidatePath } from "next/cache";
import { checkCsrf } from "@/app/lib/server/csrf-validation";
import { withRateLimit } from "@/app/lib/server/rate-limit";

const updateDetailsSchema = z.object({
  hyperlogueId: z.string(),
  maxParticipants: z.number().min(1).max(1000).optional(),
});

export const PATCH = withRateLimit(async function PATCH(request: NextRequest) {
  try {
    // CSRF Protection - Middleware handles this, but double-check for critical operations
    // This is optional as middleware already validates, but adds defense in depth
    const csrfError = await checkCsrf(request);
    if (csrfError) return csrfError;

    const token = (await cookies()).get("privy-token")?.value;

    if (!token) {
      return NextResponse.json(
        {
          message: "Authentication Error: Failed to get user token.",
          success: false,
          data: { status: "ERROR" },
        },
        { status: 401 },
      );
    }

    const payload = await decrypt(token);

    if (!payload.sub) {
      return NextResponse.json(
        {
          message: "Authentication Error: Failed to get user ID.",
          success: false,
          data: { status: "ERROR" },
        },
        { status: 401 },
      );
    }

    const userId = payload.sub;

    const body = await request.json();
    const validatedData = updateDetailsSchema.parse(body);

    // Check if user is the initiator of the hyperlogue
    const hyperlogue = await db
      .select()
      .from(hyperlogues)
      .where(eq(hyperlogues.id, validatedData.hyperlogueId))
      .limit(1);

    if (!hyperlogue.length) {
      return NextResponse.json(
        { error: "Hyperlogue not found" },
        { status: 404 },
      );
    }

    if (hyperlogue[0].userId !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Update the hyperlogue
    const updateData: any = {};
    if (validatedData.maxParticipants !== undefined) {
      updateData.maxParticipants = validatedData.maxParticipants;
    }

    await db
      .update(hyperlogues)
      .set(updateData)
      .where(eq(hyperlogues.id, validatedData.hyperlogueId));

    revalidatePath(`/hyperlogues/${validatedData.hyperlogueId}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating hyperlogue details:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
});
