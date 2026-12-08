import "server-only";

import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db";
import { hyperlogueFlags, hyperlogues, submissions } from "@/db/schema";
import { FlagStatus, ModerationStatus, canApplyDecision, type ModerationDecision } from "@/app/lib/types/moderation";

export class FlagNotFoundError extends Error {
  constructor() {
    super("Flag not found");
    this.name = "FlagNotFoundError";
  }
}

export class InvalidModerationTransitionError extends Error {
  constructor(from: string | null, decision: ModerationDecision) {
    super(`Cannot ${decision} a report with status ${from ?? "unknown"}`);
    this.name = "InvalidModerationTransitionError";
  }
}

export interface ModerationResult {
  flagId: string;
  reporterId: string;
  hyperlogueId: string;
  flaggedInsightId: string | null;
  reason: string | null;
  createdAt: string;
  previousStatus: FlagStatus;
  newStatus: FlagStatus;
}

export async function applyModerationDecision(
  flagId: string,
  decision: ModerationDecision
): Promise<ModerationResult> {
  return db.transaction(async (tx) => {
    const [flag] = await tx
      .select()
      .from(hyperlogueFlags)
      .where(eq(hyperlogueFlags.id, flagId))
      .for("update");

    if (!flag) {
      throw new FlagNotFoundError();
    }

    if (!canApplyDecision(flag.status, decision)) {
      throw new InvalidModerationTransitionError(flag.status, decision);
    }

    const isInsightReport = flag.flaggedInsightId !== null;

    // lock content so decisions on the same content run one at a time
    const [content] = isInsightReport
      ? await tx
          .select({ moderationStatus: submissions.moderationStatus })
          .from(submissions)
          .where(eq(submissions.id, flag.flaggedInsightId!))
          .for("update")
      : await tx
          .select({ moderationStatus: hyperlogues.moderationStatus })
          .from(hyperlogues)
          .where(eq(hyperlogues.id, flag.hyperlogueId))
          .for("update");

    if (!content) {
      throw new FlagNotFoundError();
    }

    const previousStatus = flag.status as FlagStatus;
    const newStatus = decision === "confirm" ? FlagStatus.ISSUE_CONFIRMED : FlagStatus.ISSUE_DENIED;

    await tx
      .update(hyperlogueFlags)
      .set({ status: newStatus, updatedAt: new Date().toISOString() })
      .where(eq(hyperlogueFlags.id, flag.id));

    let nextContentStatus: ModerationStatus | null = null;

    if (decision === "confirm") {
      if (content.moderationStatus !== ModerationStatus.ISSUE_CONFIRMED) {
        nextContentStatus = ModerationStatus.ISSUE_CONFIRMED;
      }
    } else if (previousStatus === FlagStatus.ISSUE_CONFIRMED) {
      const sameContent = isInsightReport
        ? eq(hyperlogueFlags.flaggedInsightId, flag.flaggedInsightId!)
        : and(eq(hyperlogueFlags.hyperlogueId, flag.hyperlogueId), isNull(hyperlogueFlags.flaggedInsightId));

      const [otherConfirmed] = await tx
        .select({ id: hyperlogueFlags.id })
        .from(hyperlogueFlags)
        .where(
          and(
            sameContent,
            ne(hyperlogueFlags.id, flag.id),
            eq(hyperlogueFlags.status, FlagStatus.ISSUE_CONFIRMED)
          )
        )
        .limit(1);

      if (!otherConfirmed) {
        nextContentStatus = ModerationStatus.ISSUE_DENIED;
      }
    }

    if (nextContentStatus) {
      if (isInsightReport) {
        await tx
          .update(submissions)
          .set({ moderationStatus: nextContentStatus })
          .where(eq(submissions.id, flag.flaggedInsightId!));
      } else {
        await tx
          .update(hyperlogues)
          .set({ moderationStatus: nextContentStatus })
          .where(eq(hyperlogues.id, flag.hyperlogueId));
      }
    }

    return {
      flagId: flag.id,
      reporterId: flag.userId,
      hyperlogueId: flag.hyperlogueId,
      flaggedInsightId: flag.flaggedInsightId,
      reason: flag.reason,
      createdAt: flag.createdAt,
      previousStatus,
      newStatus,
    };
  });
}
