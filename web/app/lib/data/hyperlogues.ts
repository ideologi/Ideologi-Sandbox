"use server";

import { db } from "@/db";
import { count, eq, desc, and, ne, or, inArray } from "drizzle-orm";
import { hyperlogues, users, submissions, evaluationPairs } from "@/db/schema";
import { HyperlogueStatus, ITEMS_PER_PAGE } from "../constants";
import { PaginationParams, UserRole, HyperlogueQueryResult } from "./types";
import { fetchHyperloguesByRole, calculateHyperloguePages } from "./shared";
import { titleSearch } from "./query-builder";
import { rawContentColumns, redactContent, hyperlogueContentExtras } from "../server/redaction";
import { getCurrentUser, fetchUser } from "./auth";
import { getUserBookmarkedHyperlogues } from "../query/bookmarks";
/**
 * Fetch a single hyperlogue by ID with evaluation status
 */
export async function fetchHyperlogue(id: string) {
  try {
    const bookmarkedHyperlogues = await getUserBookmarkedHyperlogues();

    const data = await db.query.hyperlogues.findFirst({
      columns: rawContentColumns,
      extras: hyperlogueContentExtras,
      where: eq(hyperlogues.id, id),
      with: {
        user: {
          columns: {
            walletAddress: true,
            privyId: true,
            profilePictureUrl: true,
            firstName: true,
            lastName: true,
            username: true,
            displayName: true,
          },
        },
        submissions: {
          columns: {
            userId: true,
          },
        },
      },
    });

    if (!data) {
      return null;
    }

    // Check evaluation status
    const userEvaluationPairs = await db.query.evaluationPairs.findMany({
      where: data?.user?.privyId
        ? eq(evaluationPairs.evaluatorId, data?.user?.privyId)
        : undefined,
      columns: {
        id: true,
        isEvaluated: true,
        hyperlogueId: true,
      },
    });

    const hyperlogueEvaluationPairs = userEvaluationPairs.filter(
      (pair) => pair.hyperlogueId === data?.id,
    );
    const isEvaluated =
      hyperlogueEvaluationPairs.length > 0 &&
      hyperlogueEvaluationPairs.every((pair) => pair.isEvaluated);

    const isBookmarked = bookmarkedHyperlogues.some(
      (bookmark) => bookmark.id === data.id,
    );

    return {
      ...data,
      isBookmarked,
      evaluationStatusData: isEvaluated,
    };
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch hyperlogue.");
  }
}

/**
 * Generic filtered hyperlogues function
 */
export async function fetchFilteredHyperlogues(
  query: string,
  currentPage: number,
  userId?: string,
) {
  const offset = (currentPage - 1) * ITEMS_PER_PAGE;

  try {
    const whereCondition = userId
      ? and(
          titleSearch(query),
          eq(hyperlogues.userId, userId),
        )
      : and(
          titleSearch(query),
          ne(hyperlogues.status, "draft"),
        );

    const hyperloguesResponse = await db.query.hyperlogues.findMany({
      where: whereCondition,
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
          ...(userId && {
            with: {
              submissions: {
                columns: {
                  userId: true,
                },
                with: {
                  hyperlogue: {
                    columns: {
                      title: true,
                      moderationStatus: true,
                      createdAt: true,
                      userId: true,
                      submissionDeadline: true,
                      evaluationPhaseLength: true,
                      evaluationStartDate: true,
                    },
                  },
                },
              },
            },
          }),
        },
      },
      limit: ITEMS_PER_PAGE,
      offset: offset,
      orderBy: desc(hyperlogues.updatedAt),
    });

    return hyperloguesResponse.map((hyperlogue) => {
      const redacted = redactContent(hyperlogue);
      const user = redacted.user as typeof redacted.user & {
        submissions?: { hyperlogue: { moderationStatus: string | null } }[];
      };
      if (!user?.submissions) {
        return redacted;
      }
      return {
        ...redacted,
        user: {
          ...user,
          submissions: user.submissions.map((submission) => ({
            ...submission,
            hyperlogue: redactContent(submission.hyperlogue),
          })),
        },
      };
    });
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch hyperlogues.");
  }
}

/**
 * Get total pages for hyperlogues query
 */
export async function fetchHyperloguesPages(query: string, userId?: string) {
  try {
    const whereCondition = userId
      ? and(
          titleSearch(query),
          eq(hyperlogues.userId, userId),
        )
      : and(
          titleSearch(query),
          ne(hyperlogues.status, "draft"),
        );

    const hyperloguesPages = await db
      .select({ count: count() })
      .from(hyperlogues)
      .where(whereCondition);

    return {
      totalPages: Math.ceil(hyperloguesPages[0].count / ITEMS_PER_PAGE),
      count: hyperloguesPages[0].count,
    };
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch total number of hyperlogues.");
  }
}

/**
 * Fetch published hyperlogues (public feed)
 */
export async function fetchPublishedHyperlogues(
  query: string,
  currentPage: number,
) {
  const offset = (currentPage - 1) * ITEMS_PER_PAGE;

  try {
    const hyperloguesResponse = await db.query.hyperlogues.findMany({
      where: and(
        titleSearch(query),
        ne(hyperlogues.status, HyperlogueStatus.DRAFT),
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
      limit: ITEMS_PER_PAGE,
      offset: offset,
      orderBy: desc(hyperlogues.updatedAt),
    });

    return hyperloguesResponse.map(redactContent);
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch hyperlogues.");
  }
}

/**
 * Fetch user activity (both created and participated hyperlogues)
 */
export async function fetchUserActivity(query: string, currentPage: number) {
  const user = await getCurrentUser();
  return fetchFilteredHyperlogues(query, currentPage, user.privyId);
}

/**
 * Get user activity pages count
 */
export async function fetchUserActivityPages(query: string) {
  const user = await getCurrentUser();

  try {
    const whereCondition = and(
      titleSearch(query),
      eq(hyperlogues.userId, user.privyId),
    );

    const [hyperloguesPages, submissionsCount] = await Promise.all([
      db.select({ count: count() }).from(hyperlogues).where(whereCondition),
      db
        .select({ count: count() })
        .from(submissions)
        .where(eq(submissions.userId, user.privyId)),
    ]);

    const totalCount = hyperloguesPages[0].count + submissionsCount[0].count;

    return Math.ceil(totalCount / ITEMS_PER_PAGE);
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch total number of user activities.");
  }
}

/**
 * Fetch user's hyperlogues (created + participated)
 */
export async function fetchUserHyperlogues(
  userId: string,
  query: string,
  currentPage: number,
) {
  const offset = (currentPage - 1) * ITEMS_PER_PAGE;

  try {
    // First, get all hyperlogue IDs where the user has submitted
    const submittedHyperlogueIds = await db.query.submissions
      .findMany({
        where: eq(submissions.userId, userId),
        columns: { hyperlogueId: true },
      })
      .then((submissions) => submissions.map((s) => s.hyperlogueId));

    // Now fetch hyperlogues
    const hyperloguesResponse = await db.query.hyperlogues.findMany({
      where: and(
        titleSearch(query),
        or(
          eq(hyperlogues.userId, userId),
          inArray(hyperlogues.id, submittedHyperlogueIds),
        ),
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
        submissions: {
          where: eq(submissions.userId, userId),
          columns: {
            id: true,
            createdAt: true,
            title: true,
            moderationStatus: true,
          },
        },
        evalautor: {
          columns: {
            evaluatorId: true,
          },
        },
      },
      limit: ITEMS_PER_PAGE,
      offset: offset,
      orderBy: desc(hyperlogues.updatedAt),
    });

    return hyperloguesResponse.map((hyperlogue) => ({
      ...redactContent(hyperlogue),
      submissions: hyperlogue.submissions.map(redactContent),
    }));
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch user's hyperlogues and participations.");
  }
}

// ========================================
// REFACTORED ROLE-BASED FUNCTIONS
// ========================================

/**
 * PARTICIPANT HYPERLOGUES - Active phase
 */
export async function fetchParticipantHyperlogues(
  query: string,
  currentPage: number,
): Promise<HyperlogueQueryResult> {
  const user = await fetchUser();
  if (!user) return { hyperlogues: [], count: 0 };

  return fetchHyperloguesByRole(
    "participant",
    "active",
    { query, currentPage },
    user,
  );
}

/**
 * INITIATOR HYPERLOGUES - Active phase
 */
export async function fetchInitiatorHyperlogues(
  query: string,
  currentPage: number,
): Promise<HyperlogueQueryResult> {
  const user = await fetchUser();
  if (!user) return { hyperlogues: [], count: 0 };

  return fetchHyperloguesByRole(
    "initiator",
    "active",
    { query, currentPage },
    user,
  );
}

/**
 * PARTICIPANT HYPERLOGUES - Evaluating phase
 */
export async function fetchParticipantEvaluatingHyperlogues(
  query: string,
  currentPage: number,
): Promise<HyperlogueQueryResult> {
  const user = await fetchUser();
  if (!user) return { hyperlogues: [], count: 0 };

  return fetchHyperloguesByRole(
    "participant",
    "evaluating",
    { query, currentPage },
    user,
  );
}

/**
 * INITIATOR HYPERLOGUES - Evaluating phase
 */
export async function fetchInitiatorEvaluatingHyperlogues(
  query: string,
  currentPage: number,
): Promise<HyperlogueQueryResult> {
  const user = await fetchUser();
  if (!user) return { hyperlogues: [], count: 0 };

  return fetchHyperloguesByRole(
    "initiator",
    "evaluating",
    { query, currentPage },
    user,
  );
}

/**
 * PARTICIPANT HYPERLOGUES - Evaluation complete
 */
export async function fetchParticipantEvaluationCompleteHyperlogues(
  query: string,
  currentPage: number,
): Promise<HyperlogueQueryResult> {
  const user = await fetchUser();
  if (!user) return { hyperlogues: [], count: 0 };

  return fetchHyperloguesByRole(
    "participant",
    "complete",
    { query, currentPage },
    user,
  );
}

/**
 * INITIATOR HYPERLOGUES - Evaluation complete
 */
export async function fetchInitiatorEvaluationCompleteHyperlogues(
  query: string,
  currentPage: number,
): Promise<HyperlogueQueryResult> {
  const user = await fetchUser();
  if (!user) return { hyperlogues: [], count: 0 };

  return fetchHyperloguesByRole(
    "initiator",
    "complete",
    { query, currentPage },
    user,
  );
}

// ========================================
// PAGINATION FUNCTIONS - REFACTORED
// ========================================

export async function fetchParticipantHyperloguesPages(
  query: string,
): Promise<number> {
  const user = await fetchUser();
  if (!user) return 0;
  return calculateHyperloguePages("participant", "active", query, user);
}

export async function fetchInitiatorHyperloguesPages(
  query: string,
): Promise<number> {
  const user = await fetchUser();
  if (!user) return 0;
  return calculateHyperloguePages("initiator", "active", query, user);
}

export async function fetchParticipantEvaluatingHyperloguesPages(
  query: string,
): Promise<number> {
  const user = await fetchUser();
  if (!user) return 0;
  return calculateHyperloguePages("participant", "evaluating", query, user);
}

export async function fetchInitiatorEvaluatingHyperloguesPages(
  query: string,
): Promise<number> {
  const user = await fetchUser();
  if (!user) return 0;
  return calculateHyperloguePages("initiator", "evaluating", query, user);
}

export async function fetchParticipantEvaluationCompleteHyperloguesPages(
  query: string,
): Promise<number> {
  const user = await fetchUser();
  if (!user) return 0;
  return calculateHyperloguePages("participant", "complete", query, user);
}

export async function fetchInitiatorEvaluationCompleteHyperloguesPages(
  query: string,
): Promise<number> {
  const user = await fetchUser();
  if (!user) return 0;
  return calculateHyperloguePages("initiator", "complete", query, user);
}

/**
 * Check if hyperlogue is eligible for claim
 */
export async function isHyperlogueEligibleForClaim(
  hyperlogueId: string,
): Promise<boolean> {
  const hyperlogue = await db.query.hyperlogues.findFirst({
    where: eq(hyperlogues.id, hyperlogueId),
  });

  if (
    hyperlogue &&
    hyperlogue.submissionDeadline &&
    hyperlogue.participantCount &&
    hyperlogue.minParticipants
  ) {
    if (
      new Date().toUTCString() > hyperlogue.submissionDeadline &&
      hyperlogue.participantCount >= hyperlogue.minParticipants
    ) {
      return true;
    } else return false;
  } else {
    return false;
  }
}
