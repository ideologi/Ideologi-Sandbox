"use server";

import { db } from "@/db";
import { eq, and, desc } from "drizzle-orm";
import { evaluationPairs, submissions } from "@/db/schema";
import { getCurrentUser } from "./auth";
import { validatePIIAccess } from "@/app/lib/server/utils";
import { redactContent } from "../server/redaction";

/**
 * Fetch evaluation pair for a hyperlogue
 */
export async function fetchEvaluationPair(hyperlogueId: string) {
  // SECURITY CHECK: Validate PII access since this function returns PII of multiple users
  await validatePIIAccess();

  const user = await getCurrentUser();

  try {
    const evaluationPair = await db.query.evaluationPairs.findMany({
      where: and(
        eq(evaluationPairs.hyperlogueId, hyperlogueId),
        eq(evaluationPairs.evaluatorId, user.privyId),
        // Fetch all evaluations, evaluated or not
        // eq(evaluationPairs.isEvaluated, false)
      ),
      orderBy: desc(evaluationPairs.isEvaluated),
      with: {
        hyperlogue: {
          columns: {
            id: true,
            title: true,
            description: true,
            moderationStatus: true,
            userId: true,
            evaluationPhaseLength: true,
            evaluationStartDate: true,
          },
          with: {
            user: {
              columns: {
                profilePictureUrl: true,
                username: true,
                firstName: true,
                lastName: true,
                displayName: true,
              },
            },
          },
        },
        submission1: {
          columns: {
            id: true,
            title: true,
            description: true,
            moderationStatus: true,
            userId: true,
          },
          with: {
            user: {
              columns: {
                firstName: true,
                lastName: true,
                displayName: true,
                profilePictureUrl: true,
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
            userId: true,
          },
          with: {
            user: {
              columns: {
                firstName: true,
                lastName: true,
                displayName: true,
                profilePictureUrl: true,
              },
            },
          },
        },
        evaluator: {
          columns: {
            privyId: true,
            username: true,
            firstName: true,
            lastName: true,
            displayName: true,
          },
        },
      },
    });

    return evaluationPair.map((pair) => ({
      ...pair,
      hyperlogue: redactContent(pair.hyperlogue),
      submission1: redactContent(pair.submission1),
      submission2: redactContent(pair.submission2),
    }));
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch evaluation pair.");
  }
}

/**
 * Check if a user has completed all their assigned evaluations for a hyperlogue
 * @param userId - The ID of the user to check
 * @param hyperlogueId - The ID of the hyperlogue to check
 * @returns Boolean indicating whether the user has completed all evaluations
 */
export async function hasUserCompletedAllEvaluations(userId: string, hyperlogueId: string) {
  try {
    // Get all evaluation pairs assigned to this user for the specified hyperlogue
    const assignedPairs = await db.query.evaluationPairs.findMany({
      where: and(
        eq(evaluationPairs.evaluatorId, userId),
        eq(evaluationPairs.hyperlogueId, hyperlogueId)
      ),
    });

    if (assignedPairs.length === 0) {
      return true;
    }

    const pairsToEvaluate = assignedPairs.length;
    let evaluatedCount = 0;

    for (const pair of assignedPairs) {
      const isEvaluated = pair.isEvaluated;

      if (isEvaluated) {
        evaluatedCount++;
      }
    }

    return evaluatedCount === pairsToEvaluate;
  } catch (error) {
    console.error("Error checking if user completed all evaluations:", error);
    throw new Error("Failed to check evaluation completion status");
  }
}
