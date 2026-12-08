export const dynamic = 'force-dynamic';

import { NextResponse } from "next/server";
import { db } from "@/db";
import { and, count, desc, eq, gt, isNull, ne } from "drizzle-orm";
import { hyperlogueFlags, hyperlogues, submissions } from "@/db/schema";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { z } from "zod";
import { sendContentFlagRecordEmail, sendFlaggedContentNotification } from "@/app/services/email/emailService";
import { enforceFlagToggleLimit, withRateLimit } from "@/app/lib/server/rate-limit";
import { FlagStatus, isModeratorDecided, type FlagState } from "@/app/lib/types/moderation";

const MAX_NEW_REPORTS_PER_DAY = 20;

const postSchema = z.object({
  hyperlogueId: z.string().uuid("Invalid hyperlogue ID"),
  reason: z.string().optional(),
  flaggedInsightId: z.string().uuid("Invalid insight ID").optional(),
});

const targetSchema = z.object({
  hyperlogueId: z.string().uuid("Invalid hyperlogue ID"),
  flaggedInsightId: z.string().uuid("Invalid insight ID").nullish(),
});

type FlagRow = typeof hyperlogueFlags.$inferSelect;

function contentKey(hyperlogueId: string, flaggedInsightId: string | null | undefined): string {
  return flaggedInsightId ? `insight:${flaggedInsightId}` : `hyperlogue:${hyperlogueId}`;
}

function sameContent(userId: string, hyperlogueId: string, flaggedInsightId: string | null | undefined) {
  return and(
    eq(hyperlogueFlags.userId, userId),
    flaggedInsightId
      ? eq(hyperlogueFlags.flaggedInsightId, flaggedInsightId)
      : and(eq(hyperlogueFlags.hyperlogueId, hyperlogueId), isNull(hyperlogueFlags.flaggedInsightId))
  );
}

async function findMemberReport(
  userId: string,
  hyperlogueId: string,
  flaggedInsightId: string | null | undefined
): Promise<FlagRow | undefined> {
  const [active] = await db
    .select()
    .from(hyperlogueFlags)
    .where(and(sameContent(userId, hyperlogueId, flaggedInsightId), ne(hyperlogueFlags.status, FlagStatus.RETRACTED)))
    .limit(1);
  if (active) return active;

  const [retracted] = await db
    .select()
    .from(hyperlogueFlags)
    .where(and(sameContent(userId, hyperlogueId, flaggedInsightId), eq(hyperlogueFlags.status, FlagStatus.RETRACTED)))
    .orderBy(desc(hyperlogueFlags.updatedAt))
    .limit(1);
  return retracted;
}

function toFlagState(report: FlagRow | undefined): FlagState {
  const status = (report?.status as FlagStatus | undefined) ?? null;
  return { status, canChange: !isModeratorDecided(status) };
}

function reviewedResponse(report: FlagRow) {
  return NextResponse.json(
    { error: "This report has already been reviewed by a moderator", ...toFlagState(report) },
    { status: 409 }
  );
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "23505";
}

export const POST = withRateLimit(async function POST(request: Request) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    const userId = payload.sub;

    const body = await request.json();
    const { hyperlogueId, reason, flaggedInsightId } = postSchema.parse(body);

    const hyperlogue = await db.query.hyperlogues.findFirst({
      where: eq(hyperlogues.id, hyperlogueId),
      columns: {
        title: true,
      }
    });

    if (!hyperlogue) {
      return NextResponse.json(
        { error: "Hyperlogue not found" },
        { status: 404 }
      );
    }

    let insight = null;
    if (flaggedInsightId) {
      insight = await db.query.submissions.findFirst({
        where: eq(submissions.id, flaggedInsightId),
        columns: {
          title: true,
          hyperlogueId: true,
        },
      });

      if (!insight) {
        return NextResponse.json({ error: "Insight not found" }, { status: 404 });
      }

      if (insight.hyperlogueId !== hyperlogueId) {
        return NextResponse.json(
          { error: "Submission does not belong to the specified hyperlogue" },
          { status: 400 }
        );
      }
    }

    const existing = await findMemberReport(userId, hyperlogueId, flaggedInsightId);

    if (existing && isModeratorDecided(existing.status)) {
      return reviewedResponse(existing);
    }

    if (existing?.status === FlagStatus.PENDING) {
      return NextResponse.json({ success: true, ...toFlagState(existing) });
    }

    if (!existing) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const [{ value: reportsToday }] = await db
        .select({ value: count() })
        .from(hyperlogueFlags)
        .where(and(eq(hyperlogueFlags.userId, userId), gt(hyperlogueFlags.createdAt, since)));

      if (reportsToday >= MAX_NEW_REPORTS_PER_DAY) {
        return NextResponse.json(
          {
            error: "Too Many Requests",
            message: `You can submit up to ${MAX_NEW_REPORTS_PER_DAY} new reports in 24 hours. Please try again later.`,
          },
          { status: 429 }
        );
      }
    }

    const limited = await enforceFlagToggleLimit(userId, contentKey(hyperlogueId, flaggedInsightId));
    if (limited) {
      return limited;
    }

    let saved: FlagRow;
    try {
      if (existing) {
        [saved] = await db
          .update(hyperlogueFlags)
          .set({
            status: FlagStatus.PENDING,
            reason: reason || null,
            updatedAt: new Date().toISOString(),
          })
          .where(and(eq(hyperlogueFlags.id, existing.id), eq(hyperlogueFlags.status, FlagStatus.RETRACTED)))
          .returning();
      } else {
        [saved] = await db
          .insert(hyperlogueFlags)
          .values({
            userId,
            hyperlogueId,
            reason: reason || null,
            status: FlagStatus.PENDING,
            flaggedInsightId: flaggedInsightId || null,
          })
          .returning();
      }
    } catch (error) {
      if (isUniqueViolation(error)) {
        const current = await findMemberReport(userId, hyperlogueId, flaggedInsightId);
        return NextResponse.json({ error: "Your report was updated by another request", ...toFlagState(current) }, { status: 409 });
      }
      throw error;
    }

    if (!saved) {
      const current = await findMemberReport(userId, hyperlogueId, flaggedInsightId);
      return NextResponse.json({ error: "Your report was updated by another request", ...toFlagState(current) }, { status: 409 });
    }

    try {
      const flagDetails = {
        hlTitle: hyperlogue.title,
        insightTitle: insight?.title || undefined,
        flagCreatedAt: new Date().toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        currentStatus: "Under Review",
        userMessage: reason || "No reason provided"
      };

      await sendFlaggedContentNotification(userId, flagDetails, 'received');
      await sendContentFlagRecordEmail({
        reportId: saved.id,
        hlTitle: hyperlogue.title,
        insightTitle: insight?.title || undefined,
      });
    } catch (emailError) {
      console.error("Failed to send flagged content email:", emailError);
    }

    return NextResponse.json({ success: true, ...toFlagState(saved) });
  } catch (error) {
    console.error("Error flagging content:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to flag content" },
      { status: 500 }
    );
  }
});

export const DELETE = withRateLimit(async function DELETE(request: Request) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    const userId = payload.sub;

    const { searchParams } = new URL(request.url);
    const { hyperlogueId, flaggedInsightId } = targetSchema.parse({
      hyperlogueId: searchParams.get("hyperlogueId"),
      flaggedInsightId: searchParams.get("flaggedInsightId"),
    });

    const existing = await findMemberReport(userId, hyperlogueId, flaggedInsightId);

    if (!existing || existing.status === FlagStatus.RETRACTED) {
      return NextResponse.json({ error: "No active report to remove", ...toFlagState(existing) }, { status: 404 });
    }

    if (isModeratorDecided(existing.status)) {
      return reviewedResponse(existing);
    }

    const limited = await enforceFlagToggleLimit(userId, contentKey(hyperlogueId, flaggedInsightId));
    if (limited) {
      return limited;
    }

    const [saved] = await db
      .update(hyperlogueFlags)
      .set({ status: FlagStatus.RETRACTED, updatedAt: new Date().toISOString() })
      .where(and(eq(hyperlogueFlags.id, existing.id), eq(hyperlogueFlags.status, FlagStatus.PENDING)))
      .returning();

    if (!saved) {
      const current = await findMemberReport(userId, hyperlogueId, flaggedInsightId);
      return NextResponse.json({ error: "Your report was updated by another request", ...toFlagState(current) }, { status: 409 });
    }

    return NextResponse.json({ success: true, ...toFlagState(saved) });
  } catch (error) {
    console.error("Error removing flag:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.errors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to remove flag" },
      { status: 500 }
    );
  }
});

export const GET = withRateLimit(async function GET(request: Request) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = targetSchema.safeParse({
      hyperlogueId: searchParams.get("hyperlogueId"),
      flaggedInsightId: searchParams.get("flaggedInsightId"),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.errors },
        { status: 400 }
      );
    }

    const { hyperlogueId, flaggedInsightId } = parsed.data;
    const report = await findMemberReport(payload.sub, hyperlogueId, flaggedInsightId);
    return NextResponse.json(toFlagState(report));
  } catch (error) {
    console.error("Error checking flag status:", error);
    return NextResponse.json(
      { error: "Failed to check flag status" },
      { status: 500 }
    );
  }
});
