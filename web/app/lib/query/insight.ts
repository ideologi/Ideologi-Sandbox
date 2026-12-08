import { eq, desc, and, sql, count, or, inArray } from "drizzle-orm";
import { db } from "@/db";
import { hyperlogues, submissions, evaluationPairs, evaluations } from "@/db/schema";
import { fetchUser } from "../data";
import { hyperlogueContentExtras, rawContentColumns, redactContent, submissionContentExtras } from "@/app/lib/server/redaction";

/**
 * Get a hyperlogue by its ID
 * @param id The ID of the hyperlogue to fetch
 * @returns The hyperlogue data with user information
 */
export async function getHyperlogueById(id: string) {
  try {
    const hyperlogue = await db.query.hyperlogues.findFirst({
      columns: rawContentColumns,
      extras: hyperlogueContentExtras,
      where: eq(hyperlogues.id, id),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
            lastName: true,
            displayName: true,
            walletAddress: true,
          },
        },
      },
    });

    if (!hyperlogue) {
      throw new Error(`Hyperlogue with ID ${id} not found`);
    }

    return hyperlogue;
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch hyperlogue.");
  }
}

/**
 * Get all submissions for a hyperlogue by hyperlogue ID
 * @param hyperlogueId The ID of the hyperlogue
 * @returns An array of submissions with user information
 */
export async function getHyperlogueSubmissions(hyperlogueId: string) {
  try {
    const submissionsList = await db.query.submissions.findMany({
      columns: rawContentColumns,
      extras: submissionContentExtras,
      where: eq(submissions.hyperlogueId, hyperlogueId),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
            lastName: true,
            displayName: true,
          },
        },
      },
      // Use SQL COALESCE to handle null mindshare values (treat as 0 for sorting)
      orderBy: [desc(sql`COALESCE(${submissions.mindshare}, 0)`)],
    });

    return submissionsList;
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch submissions for hyperlogue.");
  }
}

/**
 * Get a specific submission by ID
 * @param submissionId The ID of the submission to fetch
 * @returns The submission data with user information
 */
export async function getSubmissionById(submissionId: string) {
  try {
    const submission = await db.query.submissions.findFirst({
      columns: rawContentColumns,
      extras: submissionContentExtras,
      where: eq(submissions.id, submissionId),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
            lastName: true,
            displayName: true,
          },
        },
        hyperlogue: {
          columns: {
            id: true,
            title: true,
            description: true,
            moderationStatus: true,
            participantCount: true,
            payoutTokenSymbol: true,
            payoutAmount: true,
            submissionDeadline: true,
            payoutToken: true,
            entranceFee: true,
          },
        },
      },
    });

    if (!submission) {
      throw new Error(`Submission with ID ${submissionId} not found`);
    }

    return {
      ...submission,
      hyperlogue: redactContent(submission.hyperlogue),
    };
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch submission details.");
  }
}

/**
 * Get total count of submissions for a hyperlogue
 * @param hyperlogueId The ID of the hyperlogue
 * @returns The total number of submissions
 */
export async function getSubmissionsCount(hyperlogueId: string) {
  try {
    const { count: number } = await db
      .select({ count: count() })
      .from(submissions)
      .where(eq(submissions.hyperlogueId, hyperlogueId))
      .then((res) => res[0]);

    return number;
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to count submissions.");
  }
}

/**
 * Get evaluation pairs for a hyperlogue by hyperlogue ID
 * @param hyperlogueId The ID of the hyperlogue
 * @returns An array of evaluation pairs with submission details
 */
export async function getHyperlogueEvaluationPairs(hyperlogueId: string) {
  try {
    const pairs = await db.query.evaluationPairs.findMany({
      where: eq(evaluationPairs.hyperlogueId, hyperlogueId),
      with: {
        submission1: {
          columns: {
            id: true,
            title: true,
            description: true,
            moderationStatus: true,
            mindshare: true,
          },
          with: {
            user: {
              columns: {
                privyId: true,
                username: true,
                profilePictureUrl: true,
                firstName: true,
                lastName: true,
                displayName: true,
              },
            },
          },
        },
        submission2: {
          columns: {
            id: true,
            title: true,
            description: true,
            moderationStatus: true,
            mindshare: true,
          },
          with: {
            user: {
              columns: {
                privyId: true,
                username: true,
                profilePictureUrl: true,
                firstName: true,
                lastName: true,
                displayName: true,
              },
            },
          },
        },
      },
    });

    return pairs.map((pair) => ({
      ...pair,
      submission1: redactContent(pair.submission1),
      submission2: redactContent(pair.submission2),
    }));
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch evaluation pairs for hyperlogue.");
  }
}

/**
 * Get evaluation pairs that include the user's submissions
 * @param hyperlogueId The ID of the hyperlogue
 * @returns An array of evaluation pairs with submission details
 */
export async function getUserEvaluationPairs(hyperlogueId: string, submissionUserId?: string) {
  try {
    const user = await fetchUser();
    const userId = user?.privyId;

    if (!user || !userId) {
      throw new Error("User not found");
    }

    // Get the user's submissions for this hyperlogue or the submissions of a specified user
    const targetUserId = submissionUserId ?? userId;

    // Get the user's submissions for this hyperlogue
    const userSubmissions = await db.query.submissions.findMany({
      where: and(
        eq(submissions.hyperlogueId, hyperlogueId),
        eq(submissions.userId, targetUserId)
      ),
      columns: {
        id: true,
      },
    });

    // Get the submission IDs
    const userSubmissionIds = userSubmissions.map(sub => sub.id);

    if (userSubmissionIds.length === 0) {
      return []; // User has no submissions for this hyperlogue
    }

    // Get evaluation pairs where either submission1 or submission2 is from the user
    const pairs = await db.query.evaluationPairs.findMany({
      where: and(
        eq(evaluationPairs.hyperlogueId, hyperlogueId),
        or(
          inArray(evaluationPairs.submissionId1, userSubmissionIds),
          inArray(evaluationPairs.submissionId2, userSubmissionIds)
        )
      ),
      with: {
        submission1: {
          columns: {
            id: true,
            title: true,
            description: true,
            moderationStatus: true,
          },
          with: {
            user: {
              columns: {
                privyId: true,
                username: true,
                profilePictureUrl: true,
                firstName: true,
                lastName: true,
                displayName: true,
              },
            },
          },
        },
        submission2: {
          columns: {
            id: true,
            title: true,
            description: true,
            moderationStatus: true,
          },
          with: {
            user: {
              columns: {
                privyId: true,
                username: true,
                profilePictureUrl: true,
                firstName: true,
                lastName: true,
                displayName: true,
              },
            },
          },
        },
      },
    });
    console.log(`[Pair Cron] Found ${pairs.length} pairs for user ${targetUserId} in hyperlogue ${hyperlogueId}`);

    // For each pair, fetch all evaluations to get the accumulated mindshare values
    const pairsWithMindshares = await Promise.all(
      pairs.map(async (pair) => {
        const pairEvaluations = await db.query.evaluations.findMany({
          where: eq(evaluations.evaluationPairId, pair.id),
          columns: {
            submission1Mindshare: true,
            submission2Mindshare: true,
          },
        });

        let totalMindshare1 = 0;
        let totalMindshare2 = 0;

        pairEvaluations.forEach(evaluation => {
          totalMindshare1 += evaluation.submission1Mindshare;
          totalMindshare2 += evaluation.submission2Mindshare;
        });

        return {
          ...pair,
          submission1: {
            ...redactContent(pair.submission1),
            mindshare: totalMindshare1,
          },
          submission2: {
            ...redactContent(pair.submission2),
            mindshare: totalMindshare2,
          }
        };
      })
    );

    pairsWithMindshares.forEach(pair => {
      if (pair.submission1.mindshare === 0 && pair.submission2.mindshare === 0) {
        pair.submission1.mindshare = 50;
        pair.submission2.mindshare = 50;
      }
    });

    return pairsWithMindshares;

  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch user evaluation pairs.");
  }
}


export async function fetchUserSubmission(hyperlogueId: string) {
    const user = await fetchUser();
    const userId = user?.privyId;

    if (!user || !userId) {
      throw new Error("User not found");
    }

    const submission = await db.query.submissions.findFirst({
      columns: rawContentColumns,
      extras: submissionContentExtras,
      where: and(
        eq(submissions.hyperlogueId, hyperlogueId),
        eq(submissions.userId, userId)
      ),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
            lastName: true,
            displayName: true,
          },
        },
      },
    });

    return submission;
}
