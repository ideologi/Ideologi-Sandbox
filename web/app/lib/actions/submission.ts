"use server";

import { eq, and, sql, inArray, or, desc } from "drizzle-orm";
import { db } from "@/db";
import { submissions, evaluationPairs, evaluations, feedbacks } from "@/db/schema";
import { revalidatePath } from "next/cache";
import { fetchUser } from "../data";
import { sanitizeMarkdown } from "@/app/lib/server/sanitize";
import { requireUser } from "@/app/lib/auth/session";

/**
 * Submit an evaluation for a pair of submissions
 * - Creates a record in the evaluations table
 * - Updates the mindshare values for both submissions (accumulates points)
 * - Tracks which users have evaluated each pair
 *
 * IMPORTANT: Uses incremental mindshare updates within database transactions
 * to prevent race conditions and ensure scalability.
 */
/**
 * Incrementally update submission mindshare by adding the new evaluation scores
 * This approach is scalable and prevents race conditions by using atomic SQL operations
 */
async function updateSubmissionMindshare(
  submissionId: string,
  mindshareToAdd: number,
  tx?: any
) {
  try {
    const dbInstance = tx || db;

    // Use atomic SQL increment to prevent race conditions
    await dbInstance
      .update(submissions)
      .set({
        mindshare: sql`${submissions.mindshare} + ${mindshareToAdd}`
      })
      .where(eq(submissions.id, submissionId));

    console.log(`Added ${mindshareToAdd} mindshare to submission ${submissionId}`);
  } catch (error) {
    console.error("Error updating submission mindshare:", error);
    throw error;
  }
}

export async function fetchHyperlogueFromPairId(pairId: string) {
  try {
    const pair = await db.query.evaluationPairs.findFirst({
      where: eq(evaluationPairs.id, pairId),
      with: {
        hyperlogue: {
          columns: {
            id: true,
            evaluationCompletionDate: true,
            evaluationStartDate: true,
            evaluationPhaseLength: true,
            submissionDeadline: true,
            insightPublishingDate: true,
          },
        },
      },
    });

    return pair?.hyperlogue;
  } catch (error) {
    console.error("Error fetching hyperlogue from pair ID:", error);
    throw new Error("Failed to fetch hyperlogue from pair ID.");
  }
}

export async function submitEvaluation({
  pairId,
  submissionId1,
  mindShare1,
  submissionId2,
  mindShare2,
}: {
  pairId: string;
  submissionId1: string;
  mindShare1: number;
  submissionId2: string;
  mindShare2: number;
}) {
  try {
    await requireUser();

    const hyperlogue = await fetchHyperlogueFromPairId(pairId);
    const now = new Date();

    if (hyperlogue?.evaluationCompletionDate && (now > new Date(hyperlogue.evaluationCompletionDate))) {
      throw new Error("Evaluation period has ended");
    }

    if (!hyperlogue) {
      throw new Error("Hyperlogue not found");
    }

    const user = await fetchUser();

    if (!user || !user.privyId) {
      throw new Error("User not found");
    }

    const userId = user?.privyId;
    // Validate mindshare values
    if (mindShare1 + mindShare2 !== 100) {
      throw new Error("Mindshare values must total 100%");
    }

    if (mindShare1 < 0 || mindShare2 < 0) {
      throw new Error("Mindshare values cannot be negative");
    }

    // Check if user has already evaluated this pair
    const hasEvaluated = await hasUserEvaluatedPair(pairId, userId);
    if (hasEvaluated) {
      throw new Error("You have already evaluated this pair");
    }

    // Run the database operations in a transaction to ensure atomicity and prevent race conditions
    const newEvaluation = await db.transaction(async (tx) => {
      // Insert evaluation
      const evaluation = await tx
        .insert(evaluations)
        .values({
          evaluationPairId: pairId,
          userId,
          submission1Mindshare: mindShare1,
          submission2Mindshare: mindShare2,
        })
        .returning();

      // Update pair to mark it as evaluated
      await tx
        .update(evaluationPairs)
        .set({
          isEvaluated: true,
          // Note: evaluatedBy field removed - evaluation data now stored in evaluations table
        })
        .where(eq(evaluationPairs.id, pairId));

      // Incrementally update mindshare for both submissions within the same transaction
      // This prevents race conditions and is much more efficient than recalculating from scratch
      await updateSubmissionMindshare(submissionId1, mindShare1, tx);
      await updateSubmissionMindshare(submissionId2, mindShare2, tx);

      return evaluation[0];
    });

    revalidatePath(`/hyperlogues/${submissionId1}`);
    revalidatePath(`/hyperlogues/${submissionId2}`);

    return { success: true, data: newEvaluation };
  } catch (error) {
    console.error("Error submitting evaluation:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to submit evaluations"
    };
  }
}

/**
 * Check if a user has already evaluated a pair
 */
export async function hasUserEvaluatedPair(pairId: string, userId: string) {
  try {
    // Check if this specific user has already evaluated this pair
    // by looking in the evaluations table (the source of truth)
    const existingEvaluation = await db.query.evaluations.findFirst({
      where: and(
        eq(evaluations.evaluationPairId, pairId),
        eq(evaluations.userId, userId)
      ),
    });

    return existingEvaluation !== undefined;
  } catch (error) {
    console.error("Error checking if user evaluated pair:", error);
    return false;
  }
}

/**
 * Get an evaluation pair by ID
 */
export async function getEvaluationPairById(pairId: string) {
  try {
    const pair = await db.query.evaluationPairs.findFirst({
      where: eq(evaluationPairs.id, pairId),
    });

    return pair;
  } catch (error) {
    console.error("Error getting evaluation pair:", error);
    return null;
  }
}

/**
 * Get all feedbacks and paired submissions for a specific submission
 * This fetches all pairs where the submission is either submissionId1 or submissionId2,
 * along with the other submission in each pair
 * @param submissionId - ID of the submission to get pairs and feedbacks for
 * @returns Array of pairs with both submissions and evaluation data
 */
export async function getSubmissionFeedbacks(submissionId: string) {
  try {
    // Get all evaluation pairs containing this submission
    const pairsWithSubmission = await db.query.evaluationPairs.findMany({
      where: or(
        eq(evaluationPairs.submissionId1, submissionId),
        eq(evaluationPairs.submissionId2, submissionId)
      ),
      with: {
        submission1: {
          with: {
            user: {
              columns: {
                privyId: true,
                username: true,
                firstName: true,
                lastName: true,
                displayName: true,
                profilePictureUrl: true,
              }
            }
          }
        },
        submission2: {
          with: {
            user: {
              columns: {
                privyId: true,
                username: true,
                firstName: true,
                lastName: true,
                displayName: true,
                profilePictureUrl: true,
              }
            }
          }
        }
      },
      orderBy: [desc(evaluationPairs.createdAt)]
    });

    // For each pair, get all evaluations and feedback messages
    const pairsWithEvaluationsAndFeedbacks = await Promise.all(
      pairsWithSubmission.map(async (pair) => {
        // Get evaluations
        const evaluationsForPair = await db.query.evaluations.findMany({
          where: eq(evaluations.evaluationPairId, pair.id)
        });

        // Get feedback messages for this submission pair
        const feedbackMessages = await db.query.feedbacks.findMany({
          where: and(
            eq(feedbacks.submissionId1, pair.submissionId1),
            eq(feedbacks.submissionId2, pair.submissionId2)
          ),
          with: {
            user: {
              columns: {
                privyId: true,
                username: true,
                firstName: true,
                lastName: true,
                displayName: true,
                profilePictureUrl: true,
              }
            }
          },
          orderBy: [desc(feedbacks.createdAt)]
        });

        return {
          ...pair,
          evaluations: evaluationsForPair,
          feedbacks: feedbackMessages
        };
      })
    );

    // Format the data for easier consumption by the frontend
    const formattedPairs = pairsWithEvaluationsAndFeedbacks.map((pair, index) => {
      const isSubmission1 = pair.submissionId1 === submissionId;
      const currentSubmission = isSubmission1 ? pair.submission1 : pair.submission2;
      const otherSubmission = isSubmission1 ? pair.submission2 : pair.submission1;

      // Calculate total mindshare for each submission in this pair
      let submission1TotalMindshare = 0;
      let submission2TotalMindshare = 0;

      pair.evaluations.forEach(evaluation => {
        submission1TotalMindshare += evaluation.submission1Mindshare;
        submission2TotalMindshare += evaluation.submission2Mindshare;
      });

      const currentSubmissionMindshare = isSubmission1 ? submission1TotalMindshare : submission2TotalMindshare;
      const otherSubmissionMindshare = isSubmission1 ? submission2TotalMindshare : submission1TotalMindshare;

      // Format feedback messages
      const formattedFeedbacks = pair.feedbacks.map(feedback => {
        // Determine the author name
        const authorName = feedback.user.displayName ||
          (feedback.user.firstName && feedback.user.lastName ?
            `${feedback.user.firstName} ${feedback.user.lastName}` :
            feedback.user.username || "Anonymous");

        const createdAt = feedback.createdAt instanceof Date
          ? feedback.createdAt.toISOString()
          : feedback.createdAt;

        return {
          id: feedback.id,
          message: feedback.message,
          authorName,
          authorPicture: feedback.user.profilePictureUrl,
          createdAt
        };
      });

      return {
        id: pair.id,
        matchNumber: index + 1,
        currentSubmission: {
          id: currentSubmission.id,
          title: currentSubmission.title,
          description: currentSubmission.description,
          mindshare: currentSubmissionMindshare,
          user: currentSubmission.user
        },
        otherSubmission: {
          id: otherSubmission.id,
          title: otherSubmission.title,
          description: otherSubmission.description,
          mindshare: otherSubmissionMindshare,
          user: otherSubmission.user
        },
        isEvaluated: pair.isEvaluated,
        evaluations: pair.evaluations,
        createdAt: pair.createdAt,
        feedbacks: formattedFeedbacks
      };
    });

    return formattedPairs;
  } catch (error) {
    console.error("Error fetching submission pairs and feedbacks:", error);
    return [];
  }
}

export async function submitFeedback({
  submissionId1,
  submissionId2,
  message,
}: {
  submissionId1: string;
  submissionId2: string;
  message?: string;
}) {
  try {
    await requireUser();

    const user = await fetchUser();

    if (!user || !user.privyId) {
      throw new Error("User not found");
    }

    const userId = user?.privyId;
    // Check if message is provided
    if (!message) {
      return { success: true, message: "No feedback was provided" };
    }

    // Reject oversized input before parsing/sanitising (DoS guard).
    if (message.length > 10000) {
      return { success: false, error: "Feedback is too long" };
    }

    // Sanitize rich-text feedback before storing (XSS backstop).
    const sanitizedMessage = sanitizeMarkdown(message);
    if (!sanitizedMessage) {
      return { success: true, message: "No feedback was provided" };
    }

    // Insert feedback into database
    await db.insert(feedbacks).values({
      userId,
      submissionId1,
      submissionId2,
      message: sanitizedMessage,
    });

    // Revalidate paths
    try {
      revalidatePath('/hyperlogues/[id]');
      revalidatePath('/activity/share');
    } catch (error) {
      console.log("Failed to revalidate:", error);
    }

    return { success: true };
  } catch (error) {
    console.error("Failed to submit feedback:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to submit feedback"
    };
  }
}
