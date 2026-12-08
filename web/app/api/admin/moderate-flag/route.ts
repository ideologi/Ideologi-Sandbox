import { db } from "@/db";
import { hyperlogues, submissions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendFlaggedContentNotification } from "@/app/services/email/emailService";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { requireRole } from "@/app/lib/auth/session";
import { withRoute } from "@/app/lib/auth/with-auth";
import {
  applyModerationDecision,
  FlagNotFoundError,
  InvalidModerationTransitionError,
} from "@/app/lib/server/moderation";

const requestSchema = z.object({
  flagId: z.string().uuid("Invalid flag ID"),
  action: z.enum(["confirm", "deny"]),
});

export const POST = withRateLimit(withRoute(async function POST(request: NextRequest) {
  await requireRole("moderator");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.errors },
      { status: 400 }
    );
  }

  const { flagId, action } = parsed.data;

  let result;
  try {
    result = await applyModerationDecision(flagId, action);
  } catch (error) {
    if (error instanceof FlagNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof InvalidModerationTransitionError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Error moderating hyperlogue flag:", error);
    return NextResponse.json({ error: "Failed to moderate hyperlogue flag" }, { status: 500 });
  }

  try {
    const hyperlogue = await db.query.hyperlogues.findFirst({
      where: eq(hyperlogues.id, result.hyperlogueId),
      columns: { title: true },
    });
    const insight = result.flaggedInsightId
      ? await db.query.submissions.findFirst({
          where: eq(submissions.id, result.flaggedInsightId),
          columns: { title: true },
        })
      : null;

    if (hyperlogue) {
      await sendFlaggedContentNotification(
        result.reporterId,
        {
          hlTitle: hyperlogue.title,
          insightTitle: insight?.title || undefined,
          flagCreatedAt: new Date(result.createdAt).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          }),
          currentStatus: action === "confirm" ? "Violation Confirmed" : "No Violation Found",
          userMessage: result.reason || "No reason provided",
        },
        action === "confirm" ? "accepted" : "rejected"
      );
    }
  } catch (emailError) {
    console.error("Failed to send moderation email:", emailError);
  }

  return NextResponse.json({ success: true, status: result.newStatus });
}));
