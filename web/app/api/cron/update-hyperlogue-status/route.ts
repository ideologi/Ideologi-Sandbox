import { NextResponse } from "next/server";
import { db } from "@/db";
import { hyperlogues, submissions, platformSettings } from "@/db/schema";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { and, eq, sql, count, ne } from "drizzle-orm";
import { hyperlogueCancellationNotification, hyperlogueApprovedNotification, hyperlogueUnderValidationNotification,hyperlogueCompletionNotification, hyperlogueUnderEvaluationNotification, userFollowingNotification } from "@/app/services/email/emailService";
import { env } from "@/env";
import { publicClient } from "@/app/lib/server/public-client";
import { HyperLogue_ABI } from "@/app/lib/contract";
import { hlAddress } from "@/app/lib/constants";
import { withTrustedPIIAccess } from "@/app/lib/server/utils";

interface NotificationTask {
  hyperlogueId: string;
  newStatus: string;
  promise: Promise<any>;
}

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization");
  if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return withTrustedPIIAccess(
    { source: "cron", route: "/api/cron/update-hyperlogue-status" },
    () => updateHyperlogueStatuses()
  );
}

async function updateHyperlogueStatuses() {
  // Array to collect all notification promises
  const notificationPromises: NotificationTask[] = [];
  try {
    const now = new Date().toISOString();

    // Get all active hyperlogues that aren't in terminal states
    const activeHyperloguesPromise = db
      .select()
      .from(hyperlogues)
      .where(
        and(
          ne(hyperlogues.status, HyperlogueStatus.CANCELLED),
          ne(hyperlogues.status, HyperlogueStatus.COMPLETED),
          ne(hyperlogues.status, HyperlogueStatus.REFUNDED),
          ne(hyperlogues.status, HyperlogueStatus.REJECTED),
          ne(hyperlogues.status, HyperlogueStatus.DRAFT)
        )
      );

    const settingsPromise = db.select().from(platformSettings).limit(1);

    const minOffsetPromise = publicClient.readContract({
      address: hlAddress as `0x${string}`,
      abi: HyperLogue_ABI,
      functionName: "getMinOffsetForSubmissionStart",
      args: [],
    });

    const [activeHyperlogues, settings, minOffsetTuple] = await Promise.all([
      activeHyperloguesPromise,
      settingsPromise,
      minOffsetPromise,
    ]);
    const autoPublishHyperlogueAfterDeadline =
      settings[0]?.autoPublishHyperlogueAfterDeadline ?? false;

    // Use the max offset across all hyperlogue types as a safe buffer
    const offsetTuple = minOffsetTuple as any;
    const bufferTimeSeconds = Math.max(
      Number(offsetTuple?.fundedOffset ?? (Array.isArray(offsetTuple) ? offsetTuple[0] : 0)),
      Number(offsetTuple?.unfundedOffset ?? (Array.isArray(offsetTuple) ? offsetTuple[1] : 0)),
      Number(offsetTuple?.tokenExchangeOffset ?? (Array.isArray(offsetTuple) ? offsetTuple[2] : 0)),
    );

    const updates = activeHyperlogues.map(async (hyperlogue) => {
      let newStatus = hyperlogue.status;

      if (
        hyperlogue.status === HyperlogueStatus.UNPUBLISHED &&
        autoPublishHyperlogueAfterDeadline &&
        hyperlogue.submissionDeadline &&
        new Date(hyperlogue.submissionDeadline).getTime() > new Date(now).getTime() &&
        (new Date(hyperlogue.createdAt)).getTime() + bufferTimeSeconds * 1000 < new Date(now).getTime()
      ) {
        newStatus = HyperlogueStatus.PUBLISHED;
      }

      // Check if submission deadline has passed and minimum participants not met
      if (
        hyperlogue.status === HyperlogueStatus.PUBLISHED &&
        hyperlogue.submissionDeadline &&
        new Date(hyperlogue.submissionDeadline) < new Date(now)
      ) {
        // Count submissions for this hyperlogue
        const submissionCount = await db
          .select({ count: count() })
          .from(submissions)
          .where(eq(submissions.hyperlogueId, hyperlogue.id))
          .then(result => result[0]?.count || 0);

        // If minimum participants not met, cancel the hyperlogue
        if (submissionCount < (hyperlogue.minParticipants || 0)) {
          newStatus = HyperlogueStatus.CANCELLED;
        }
      }

      // Check for EVALUATING status
      if (
        hyperlogue.evaluationStartDate &&
        new Date(hyperlogue.evaluationStartDate) <= new Date(now) &&
        (!hyperlogue.evaluationCompletionDate ||
          new Date(hyperlogue.evaluationCompletionDate) > new Date(now))
      ) {

        const submissionCount = await db
          .select({ count: count() })
          .from(submissions)
          .where(eq(submissions.hyperlogueId, hyperlogue.id))
          .then(result => result[0]?.count || 0);

        // If minimum participants not met, cancel the hyperlogue
        if (submissionCount < (hyperlogue.minParticipants || 0)) {
          newStatus = HyperlogueStatus.CANCELLED;
        } else {
          newStatus = HyperlogueStatus.EVALUATING;
        }
      }

      // Check for EVALUATION_COMPLETE status
      if (
        hyperlogue.evaluationCompletionDate &&
        new Date(hyperlogue.evaluationCompletionDate) <= new Date(now) &&
        (!hyperlogue.insightPublishingDate ||
          new Date(hyperlogue.insightPublishingDate) > new Date(now))
      ) {
        newStatus = HyperlogueStatus.EVALUATION_COMPLETE;
      }

      // Check for COMPLETED status
      if (
        hyperlogue.insightPublishingDate &&
        new Date(hyperlogue.insightPublishingDate) <= new Date(now)
      ) {
        newStatus = HyperlogueStatus.COMPLETED;
      }

      // Only update if status has changed
      if (newStatus !== hyperlogue.status) {
        // Only send notifications if we haven't already notified for this status
        if (hyperlogue.lastNotifiedStatus !== newStatus) {
          // Create notification promises based on new status and collect them with hyperlogue context
          if (newStatus === HyperlogueStatus.CANCELLED) {
            notificationPromises.push({
              hyperlogueId: hyperlogue.id,
              newStatus,
              promise: hyperlogueCancellationNotification(hyperlogue.id)
            });
          } else if (newStatus === HyperlogueStatus.PUBLISHED) {
            notificationPromises.push({
              hyperlogueId: hyperlogue.id,
              newStatus,
              promise: hyperlogueApprovedNotification(hyperlogue.id)
            });
            notificationPromises.push({
              hyperlogueId: hyperlogue.id,
              newStatus,
              promise: userFollowingNotification(hyperlogue.userId, "create", hyperlogue.id)
            });
          } else if (newStatus === HyperlogueStatus.COMPLETED && hyperlogue.isPayoutRootPosted) {
            notificationPromises.push({
              hyperlogueId: hyperlogue.id,
              newStatus,
              promise: hyperlogueCompletionNotification(hyperlogue.id)
            });
          } else if (newStatus === HyperlogueStatus.EVALUATION_COMPLETE) {
            notificationPromises.push({
              hyperlogueId: hyperlogue.id,
              newStatus,
              promise: hyperlogueUnderValidationNotification(hyperlogue.id)
            });
          } else if (newStatus === HyperlogueStatus.EVALUATING) {
            notificationPromises.push({
              hyperlogueId: hyperlogue.id,
              newStatus,
              promise: hyperlogueUnderEvaluationNotification(hyperlogue.id)
            });
          }
        } else {
          console.log(`Skipping notification for hyperlogue ${hyperlogue.id}: Status ${newStatus} already notified.`);
        }

        // Update status only (not lastNotifiedStatus yet)
        return db
          .update(hyperlogues)
          .set({
            status: newStatus
          })
          .where(eq(hyperlogues.id, hyperlogue.id));
      }
    });

    // First, wait for all database updates to complete
    await Promise.all(updates.filter(Boolean));

    // Then, send all notifications and track which ones succeed
    const notificationResults = await Promise.allSettled(
      notificationPromises.map(n => n.promise)
    );

    // Update lastNotifiedStatus only for hyperlogues where all notifications succeeded
    const successfulNotifications = new Map<string, string>();
    notificationPromises.forEach((notification, index) => {
      const result = notificationResults[index];
      if (result.status === 'fulfilled') {
        successfulNotifications.set(notification.hyperlogueId, notification.newStatus);
      } else {
        console.error(
          `Notification failed for hyperlogue ${notification.hyperlogueId} (status: ${notification.newStatus}):`,
          result.reason
        );
      }
    });

    // Group by hyperlogue and check if ALL notifications for that hyperlogue succeeded
    const hyperlogueNotificationStatus = new Map<string, { newStatus: string, allSucceeded: boolean }>();
    notificationPromises.forEach(notification => {
      if (!hyperlogueNotificationStatus.has(notification.hyperlogueId)) {
        hyperlogueNotificationStatus.set(notification.hyperlogueId, {
          newStatus: notification.newStatus,
          allSucceeded: true
        });
      }
    });

    notificationResults.forEach((result, index) => {
      const notification = notificationPromises[index];
      if (result.status === 'rejected') {
        const entry = hyperlogueNotificationStatus.get(notification.hyperlogueId);
        if (entry) {
          entry.allSucceeded = false;
        }
      }
    });

    // Update lastNotifiedStatus only for hyperlogues where all notifications succeeded
    const lastNotifiedStatusUpdates = Array.from(hyperlogueNotificationStatus.entries())
      .filter(([_, status]) => status.allSucceeded)
      .map(([hyperlogueId, status]) =>
        db
          .update(hyperlogues)
          .set({ lastNotifiedStatus: status.newStatus })
          .where(eq(hyperlogues.id, hyperlogueId))
      );

    await Promise.all(lastNotifiedStatusUpdates);

    console.log(
      `Successfully sent notifications for ${successfulNotifications.size} hyperlogues, ` +
      `failed for ${notificationPromises.length - successfulNotifications.size}`
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating hyperlogue statuses:", error);
    return NextResponse.json(
      { error: "Failed to update hyperlogue statuses" },
      { status: 500 }
    );
  }
}
