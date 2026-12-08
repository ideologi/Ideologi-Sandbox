import { NextResponse } from "next/server";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { db } from "@/db";
import { supportTickets } from "@/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { withRateLimit } from "@/app/lib/server/rate-limit";

export const PATCH = withRateLimit(async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params;
  try {
    // Verify admin status using contract-based roles
    const { isAuthorized } = await validateAdminAccess();
    if (!isAuthorized) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const { status } = await request.json();
    if (!status) {
      return new NextResponse("Missing status", { status: 400 });
    }

    const updatedTicket = await db
      .update(supportTickets)
      .set({
        status,
        updatedAt: new Date().toISOString(),
        ...(status === "resolved" ? { resolvedAt: new Date().toISOString() } : {}),
      })
      .where(eq(supportTickets.id, params.id))
      .returning();

    // Revalidate the admin page to refresh the support tickets data
    revalidatePath("/admin");

    return NextResponse.json(updatedTicket[0]);
  } catch (error) {
    console.error("Error updating support ticket:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
});
