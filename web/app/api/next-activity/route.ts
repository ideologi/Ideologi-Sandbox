import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import { db } from "@/db";
import { hyperlogues, submissions, evaluationPairs } from "@/db/schema";
import { eq, and, or, ne } from "drizzle-orm";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { redactedColumn } from "@/app/lib/server/redaction";

export const GET = withRateLimit(async function GET(request: Request) {
  try {
    // Get the Privy access token
    const token = (await cookies()).get("privy-token")?.value;

    if (!token) {
      return NextResponse.json(
        {
          error: "Authentication required",
          nextActivity: null,
          timeRemaining: { days: 0, hours: 0, minutes: 0 },
        },
        { status: 401 },
      );
    }

    let payload;
    try {
      payload = await decrypt(token);
    } catch (error) {
      return NextResponse.json(
        {
          error: "Invalid token",
          nextActivity: null,
          timeRemaining: { days: 0, hours: 0, minutes: 0 },
        },
        { status: 401 },
      );
    }

    if (!payload.sub) {
      return NextResponse.json(
        {
          error: "Invalid user",
          nextActivity: null,
          timeRemaining: { days: 0, hours: 0, minutes: 0 },
        },
        { status: 401 },
      );
    }

    const userId = payload.sub;
    const now = new Date();

    // Find hyperlogues where the user is a participant (has a submission) or is the initiator
    // Only include active hyperlogues (exclude drafts, cancelled, refunded, etc.)
    const userHyperlogues = await db
      .select({
        id: hyperlogues.id,
        title: redactedColumn<string>(hyperlogues.title, hyperlogues.moderationStatus),
        userId: hyperlogues.userId,
        status: hyperlogues.status,
        submissionDeadline: hyperlogues.submissionDeadline,
        evaluationStartDate: hyperlogues.evaluationStartDate,
        evaluationCompletionDate: hyperlogues.evaluationCompletionDate,
        insightPublishingDate: hyperlogues.insightPublishingDate,
        isPayoutRootPosted: hyperlogues.isPayoutRootPosted,
      })
      .from(hyperlogues)
      .leftJoin(submissions, eq(submissions.hyperlogueId, hyperlogues.id))
      .where(
        and(
          or(
            eq(hyperlogues.userId, userId), // User is the initiator
            eq(submissions.userId, userId), // User is a participant
          ),
          // Filter out inactive statuses
          ne(hyperlogues.status, HyperlogueStatus.DRAFT),
          ne(hyperlogues.status, HyperlogueStatus.CANCELLED),
          ne(hyperlogues.status, HyperlogueStatus.UNPUBLISHED),
          ne(hyperlogues.status, HyperlogueStatus.REJECTED),
          ne(hyperlogues.status, HyperlogueStatus.REFUNDED),
        ),
      )
      .groupBy(
        hyperlogues.id,
        hyperlogues.title,
        hyperlogues.moderationStatus,
        hyperlogues.userId,
        hyperlogues.status,
        hyperlogues.submissionDeadline,
        hyperlogues.evaluationStartDate,
        hyperlogues.evaluationCompletionDate,
        hyperlogues.insightPublishingDate,
        hyperlogues.isPayoutRootPosted,
      );

    if (userHyperlogues.length === 0) {
      return NextResponse.json({
        nextActivity: null,
        timeRemaining: { days: 0, hours: 0, minutes: 0 },
      });
    }

    // Find the next upcoming activity across all user's hyperlogues
    const upcomingActivities = [];

    for (const hyperlogue of userHyperlogues) {
      const isInitiator = hyperlogue.userId === userId;

      // Check for upcoming activities based on hyperlogue status and dates
      if (
        hyperlogue.submissionDeadline &&
        new Date(hyperlogue.submissionDeadline) > now
      ) {
        upcomingActivities.push({
          hyperlogueId: hyperlogue.id,
          hyperlogueTitle: hyperlogue.title,
          activityType: "submission_deadline",
          activityDescription: "Submission deadline",
          targetDate: new Date(hyperlogue.submissionDeadline),
          isForInitiator: false, // Both initiators and participants care about this
          navigationUrl: `/hyperlogues/${hyperlogue.id}`,
        });
      }

      if (
        hyperlogue.evaluationStartDate &&
        new Date(hyperlogue.evaluationStartDate) > now
      ) {
        upcomingActivities.push({
          hyperlogueId: hyperlogue.id,
          hyperlogueTitle: hyperlogue.title,
          activityType: "evaluation_start",
          activityDescription: "Evaluation phase begins",
          targetDate: new Date(hyperlogue.evaluationStartDate),
          isForInitiator: false, // Both initiators and participants care about this
          navigationUrl: `/hyperlogues/${hyperlogue.id}`, // Go to main hyperlogue page, not evaluation page
        });
      }

      // Check if user is currently in evaluation phase and has pending evaluations
      if (
        hyperlogue.evaluationStartDate &&
        hyperlogue.evaluationCompletionDate &&
        new Date(hyperlogue.evaluationStartDate) <= now &&
        new Date(hyperlogue.evaluationCompletionDate) > now
      ) {
        // Check if user has pending evaluation pairs
        const userEvaluationPairs = await db
          .select({
            id: evaluationPairs.id,
            isEvaluated: evaluationPairs.isEvaluated,
          })
          .from(evaluationPairs)
          .where(
            and(
              eq(evaluationPairs.hyperlogueId, hyperlogue.id),
              eq(evaluationPairs.evaluatorId, userId),
              eq(evaluationPairs.isEvaluated, false)
            )
          );

        if (userEvaluationPairs.length > 0) {
          upcomingActivities.push({
            hyperlogueId: hyperlogue.id,
            hyperlogueTitle: hyperlogue.title,
            activityType: "evaluation_pending",
            activityDescription: `Complete evaluations (${userEvaluationPairs.length} remaining)`,
            targetDate: new Date(hyperlogue.evaluationCompletionDate),
            isForInitiator: false,
            navigationUrl: `/hyperlogues/${hyperlogue.id}/evaluation`,
          });
        }
      }

      if (
        hyperlogue.evaluationCompletionDate &&
        new Date(hyperlogue.evaluationCompletionDate) > now
      ) {
        // Check if evaluation has actually started
        const evaluationHasStarted = hyperlogue.evaluationStartDate &&
          new Date(hyperlogue.evaluationStartDate) <= now;

        upcomingActivities.push({
          hyperlogueId: hyperlogue.id,
          hyperlogueTitle: hyperlogue.title,
          activityType: "evaluation_end",
          activityDescription: "Evaluation phase ends",
          targetDate: new Date(hyperlogue.evaluationCompletionDate),
          isForInitiator: false, // Both initiators and participants care about this
          navigationUrl: evaluationHasStarted
            ? `/hyperlogues/${hyperlogue.id}/evaluation`
            : `/hyperlogues/${hyperlogue.id}`, // If evaluation hasn't started, go to main page
        });
      }

      if (
        hyperlogue.insightPublishingDate &&
        new Date(hyperlogue.insightPublishingDate) > now
      ) {
        upcomingActivities.push({
          hyperlogueId: hyperlogue.id,
          hyperlogueTitle: hyperlogue.title,
          activityType: "results_available",
          activityDescription: "Results available",
          targetDate: new Date(hyperlogue.insightPublishingDate),
          isForInitiator: false, // Both initiators and participants care about this
          navigationUrl: `/hyperlogues/${hyperlogue.id}/insight`,
        });
      }

      // Special case: Post results (only for initiators after evaluation completion)
      if (
        isInitiator &&
        hyperlogue.evaluationCompletionDate &&
        new Date(hyperlogue.evaluationCompletionDate) <= now &&
        !hyperlogue.isPayoutRootPosted &&
        hyperlogue.status === "evaluation_completed"
      ) {
        upcomingActivities.push({
          hyperlogueId: hyperlogue.id,
          hyperlogueTitle: hyperlogue.title,
          activityType: "post_results",
          activityDescription: "Post results (action required)",
          targetDate: new Date(hyperlogue.evaluationCompletionDate), // Already past, but needs action
          isForInitiator: true,
          navigationUrl: `/hyperlogues/${hyperlogue.id}`,
        });
      }
    }

    // Sort by target date to find the next activity
    upcomingActivities.sort(
      (a, b) => a.targetDate.getTime() - b.targetDate.getTime(),
    );

    if (upcomingActivities.length === 0) {
      return NextResponse.json({
        nextActivity: null,
        timeRemaining: { days: 0, hours: 0, minutes: 0 },
      });
    }

    const nextActivity = upcomingActivities[0];
    const timeDiff = nextActivity.targetDate.getTime() - now.getTime();

    // Calculate time remaining
    const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
    const hours = Math.floor(
      (timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
    );
    const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));

    return NextResponse.json({
      nextActivity: {
        hyperlogueId: nextActivity.hyperlogueId,
        hyperlogueTitle: nextActivity.hyperlogueTitle,
        activityType: nextActivity.activityType,
        activityDescription: nextActivity.activityDescription,
        targetDate: nextActivity.targetDate.toISOString(),
        isForInitiator: nextActivity.isForInitiator,
        navigationUrl: nextActivity.navigationUrl,
      },
      timeRemaining: {
        days: Math.max(0, days),
        hours: Math.max(0, hours),
        minutes: Math.max(0, minutes),
      },
    });
  } catch (error) {
    console.error("Error fetching next activity:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        nextActivity: null,
        timeRemaining: { days: 0, hours: 0, minutes: 0 },
      },
      { status: 500 },
    );
  }
});
