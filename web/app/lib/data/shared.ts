"use server";

import { db } from "@/db";
import { count, like, eq, desc } from "drizzle-orm";
import { evaluationPairs, hyperlogues, submissions } from "@/db/schema";
import { HyperlogueStatus, ITEMS_PER_PAGE } from "../constants";
import { PaginationParams, UserRole } from "./types";
import { getUserBookmarkedHyperlogues } from "../query/bookmarks";
import { getHyperlogueFlags } from "../query/flags";
import { HyperlogueQueryBuilder } from "./query-builder";
import { rawContentColumns, hyperlogueContentExtras } from "../server/redaction";

/**
 * Unified function to fetch hyperlogues by role with all common logic
 */
export async function fetchHyperloguesByRole(
  role: UserRole,
  phase: "active" | "evaluating" | "complete",
  { query, currentPage }: PaginationParams,
  user: { privyId: string },
) {
  const offset = (currentPage - 1) * ITEMS_PER_PAGE;
  const now = new Date().toISOString();

  try {
    const [bookmarkedHyperlogues, hyperlogueFlags] = await Promise.all([
      getUserBookmarkedHyperlogues(),
      getHyperlogueFlags(),
    ]);

    const queryBuilder = new HyperlogueQueryBuilder(query);

    // Role-specific conditions
    if (role === "initiator") {
      queryBuilder.withCreator(user.privyId);
    } else {
      queryBuilder.excludeCreator(user.privyId);
    }

    // Phase-specific conditions
    switch (phase) {
      case "active":
        queryBuilder
          .withStatus(HyperlogueStatus.PUBLISHED)
          .withDeadlineAfter(now);
        break;

      case "evaluating":
        queryBuilder.withStatus(HyperlogueStatus.EVALUATING);
        break;

      case "complete":
        queryBuilder.withStatus([
          HyperlogueStatus.COMPLETED,
          HyperlogueStatus.EVALUATION_COMPLETE,
        ]);
        break;
    }

    // For participants, filter by submission involvement
    let userHyperlogueIds: string[] = [];
    if (role === "participant") {
      const userSubmissions = await db.query.submissions.findMany({
        where: eq(submissions.userId, user.privyId),
        columns: { hyperlogueId: true },
      });
      userHyperlogueIds = userSubmissions.map((sub) => sub.hyperlogueId);

      if (userHyperlogueIds.length === 0) {
        return { hyperlogues: [], count: 0 };
      }
      queryBuilder.withHyperlogueIds(userHyperlogueIds);
    }

    const whereCondition = queryBuilder.build();

    // Execute query and count in parallel
    const [hyperloguesResponse, countResult] = await Promise.all([
      db.query.hyperlogues.findMany({
        columns: rawContentColumns,
        extras: hyperlogueContentExtras,
        where: whereCondition,
        with: {
          user: {
            columns: {
              walletAddress: true,
              privyId: true,
              profilePictureUrl: true,
              firstName: true,
              lastName: true,
              displayName: true,
            },
          },
          submissions: {
            columns: {
              userId: true,
            },
          },
        },
        limit: ITEMS_PER_PAGE,
        offset,
        orderBy: [desc(hyperlogues.createdAt)],
      }),
      db.select({ count: count() }).from(hyperlogues).where(whereCondition),
    ]);

    // Get user's evaluation pairs to determine evaluation status
    const userEvaluationPairs = await db.query.evaluationPairs.findMany({
      where: eq(evaluationPairs.evaluatorId, user.privyId),
      columns: {
        id: true,
        isEvaluated: true,
        hyperlogueId: true,
      },
    });

    // Helper function to check if user has completed ALL evaluations for a hyperlogue
    const hasCompletedAllEvaluations = (hyperlogueId: string) => {
      const hyperloguePairs = userEvaluationPairs.filter(ep => ep.hyperlogueId === hyperlogueId);
      if (hyperloguePairs.length === 0) return false; // No evaluation pairs assigned
      return hyperloguePairs.every(ep => ep.isEvaluated); // All pairs must be evaluated
    };

    // Add computed properties
    const enrichedHyperlogues = hyperloguesResponse.map((hyperlogue) => ({
      ...hyperlogue,
      currentUserId: user.privyId,
      isBookmarked: bookmarkedHyperlogues.some((bh) => bh.id === hyperlogue.id),
      isEvaluated: hasCompletedAllEvaluations(hyperlogue.id),
      isFlagged: hyperlogueFlags.some(
        (hf) => hf.hyperlogueId === hyperlogue.id,
      ),
      ...(role === "participant" && {
        isParticipant: hyperlogue.submissions?.some(
          (s) => s.userId === user.privyId,
        ),
      }),
    }));

    return {
      hyperlogues: enrichedHyperlogues,
      count: Number(countResult[0].count),
    };
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error(`Failed to fetch ${role} ${phase} hyperlogues.`);
  }
}

/**
 * Calculate pagination for hyperlogues
 */
export async function calculateHyperloguePages(
  role: UserRole,
  phase: "active" | "evaluating" | "complete",
  query: string,
  user: { privyId: string },
): Promise<number> {
  try {
    const queryBuilder = new HyperlogueQueryBuilder(query);
    const now = new Date().toISOString();

    // Apply same filters as main query
    if (role === "initiator") {
      queryBuilder.withCreator(user.privyId);
    } else {
      queryBuilder.excludeCreator(user.privyId);
    }

    switch (phase) {
      case "active":
        queryBuilder
          .withStatus(HyperlogueStatus.PUBLISHED)
          .withDeadlineAfter(now);
        break;
      case "evaluating":
        queryBuilder.withStatus(HyperlogueStatus.EVALUATING);
        break;
      case "complete":
        queryBuilder.withStatus([
          HyperlogueStatus.COMPLETED,
          HyperlogueStatus.EVALUATION_COMPLETE,
        ]);
        break;
    }

    // Handle participant submission filtering
    if (role === "participant") {
      const userSubmissions = await db.query.submissions.findMany({
        where: eq(submissions.userId, user.privyId),
        columns: { hyperlogueId: true },
      });
      const userHyperlogueIds = userSubmissions.map((sub) => sub.hyperlogueId);

      if (userHyperlogueIds.length === 0) return 0;
      queryBuilder.withHyperlogueIds(userHyperlogueIds);
    }

    const countResult = await db
      .select({ count: count() })
      .from(hyperlogues)
      .where(queryBuilder.build());

    return Math.ceil(Number(countResult[0].count) / ITEMS_PER_PAGE);
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch total pages.");
  }
}
