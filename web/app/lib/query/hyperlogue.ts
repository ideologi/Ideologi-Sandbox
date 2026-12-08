import {
  and,
  ne,
  gt,
  asc,
  desc,
  lte,
  count,
  eq,
  exists,
  not,
  or,
  inArray,
} from "drizzle-orm";
import { db } from "@/db";
import { hyperlogues, hyperlogueFlags, userRelationships, evaluationPairs } from "@/db/schema";
import { HyperlogueStatus, ITEMS_PER_PAGE } from "@/app/lib/constants";
import { FlagStatus } from "@/app/lib/types/moderation";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { fetchUser, fetchOptionalUser } from "../data";
import { getUserBookmarkedHyperlogues } from "./bookmarks";
import { getHyperlogueFlags } from "./flags";
import { titleSearch } from "../data/query-builder";
import { rawContentColumns, hyperlogueContentExtras } from "@/app/lib/server/redaction";

const ACTIVE_REPORT_STATUSES = [FlagStatus.PENDING, FlagStatus.ISSUE_CONFIRMED];

// Leaves out hyperlogues with a report on the hyperlogue or any of its insights that is
// waiting for review or was confirmed. A report a moderator denied no longer hides it.
function withoutActiveReports() {
  return not(
    exists(
      db
        .select({ id: hyperlogueFlags.id })
        .from(hyperlogueFlags)
        .where(
          and(
            eq(hyperlogueFlags.hyperlogueId, hyperlogues.id),
            inArray(hyperlogueFlags.status, ACTIVE_REPORT_STATUSES)
          )
        )
    )
  );
}

interface PaginationResult {
  totalPages: number;
  count: number;
}

export async function fetchOpenHyperlogues(query: string, currentPage: number) {
  const now = new Date().toISOString();

  try {
    // Public list: a logged-out visitor sees every open published hyperlogue.
    // A logged-in user additionally has the people they follow filtered out
    // (those appear in the "Following" section) and gets bookmark/flag flags.
    // fetchOptionalUser returns null only for a genuine no-session; real
    // errors still surface via the surrounding try/catch.
    const user = await fetchOptionalUser();

    const bookmarkedHyperlogues = await getUserBookmarkedHyperlogues();
    const hyperlogueFlags = await getHyperlogueFlags();

    const openHyperlogues = await db.query.hyperlogues.findMany({
      columns: rawContentColumns,
      extras: hyperlogueContentExtras,
      where: and(
        titleSearch(query),
        withoutActiveReports(),
        gt(hyperlogues.submissionDeadline, now),
        eq(hyperlogues.status, HyperlogueStatus.PUBLISHED),
        user?.privyId
          ? not(
              exists(
                db
                  .select()
                  .from(userRelationships)
                  .where(
                    and(
                      eq(userRelationships.followerId, user.privyId),
                      eq(userRelationships.followingId, hyperlogues.userId)
                    )
                  )
              )
            )
          : undefined
      ),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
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
      offset: (currentPage - 1) * ITEMS_PER_PAGE,
      orderBy: asc(hyperlogues.submissionDeadline),
    });

    const hyperloguesWithCurrentUser = openHyperlogues.map(hyperlogue => ({
      ...hyperlogue,
      currentUserId: user?.privyId,
    }));

    return hyperloguesWithCurrentUser.map(hyperlogue => ({
      ...hyperlogue,
      isBookmarked: bookmarkedHyperlogues.some(bh => bh.id === hyperlogue.id),
      isFlagged: hyperlogueFlags.some(hf => hf.hyperlogueId === hyperlogue.id),
    }));
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch open hyperlogues.");
  }
}

export async function fetchInProgressHyperlogues(
  query: string,
  currentPage: number
) {
  const now = new Date().toISOString();

  try {
    const payload = await validatePrivyToken().catch(() => null);

    const bookmarkedHyperlogues = await getUserBookmarkedHyperlogues();
    const hyperlogueFlags = await getHyperlogueFlags();

    const inProgressHyperlogues = await db.query.hyperlogues.findMany({
      columns: rawContentColumns,
      extras: hyperlogueContentExtras,
      where: and(
        titleSearch(query),
        withoutActiveReports(),
        or(
          eq(hyperlogues.status, HyperlogueStatus.EVALUATING),
          and(
            lte(hyperlogues.submissionDeadline, now),
            gt(hyperlogues.evaluationStartDate, now),
            ne(hyperlogues.status, HyperlogueStatus.DRAFT),
            ne(hyperlogues.status, HyperlogueStatus.CANCELLED),
            ne(hyperlogues.status, HyperlogueStatus.UNPUBLISHED),
            ne(hyperlogues.status, HyperlogueStatus.REJECTED),
            ne(hyperlogues.status, HyperlogueStatus.REFUNDED),
        )
      ),
        // Only include hyperlogues where user is not following the creator
        payload?.sub
          ? not(
              exists(
                db
                  .select()
                  .from(userRelationships)
                  .where(
                    and(
                      eq(userRelationships.followerId, payload.sub),
                      eq(userRelationships.followingId, hyperlogues.userId),
                    )
                  )
              )
            )
          : undefined
      ),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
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
      offset: (currentPage - 1) * ITEMS_PER_PAGE,
      orderBy: asc(hyperlogues.evaluationCompletionDate),
    });

    // Get user's evaluation pairs to determine evaluation status
    const userEvaluationPairs = payload?.sub ? await db.query.evaluationPairs.findMany({
      where: eq(evaluationPairs.evaluatorId, payload.sub),
      columns: {
        id: true,
        isEvaluated: true,
        hyperlogueId: true,
      },
    }) : [];

    // Helper function to check if user has completed ALL evaluations for a hyperlogue
    const hasCompletedAllEvaluations = (hyperlogueId: string) => {
      const hyperloguePairs = userEvaluationPairs.filter(ep => ep.hyperlogueId === hyperlogueId);
      if (hyperloguePairs.length === 0) return false; // No evaluation pairs assigned
      return hyperloguePairs.every(ep => ep.isEvaluated); // All pairs must be evaluated
    };

    return inProgressHyperlogues.map(hyperlogue => ({
      ...hyperlogue,
      currentUserId: payload?.sub,
      isBookmarked: bookmarkedHyperlogues.some(bh => bh.id === hyperlogue.id),
      isParticipant: hyperlogue.submissions?.some(s => s.userId === payload?.sub),
      isEvaluated: hasCompletedAllEvaluations(hyperlogue.id),
      isFlagged: hyperlogueFlags.some(hf => hf.hyperlogueId === hyperlogue.id),
    }));
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch in-progress hyperlogues.");
  }
}

export async function fetchPostedHyperlogues(
  query: string,
  currentPage: number
) {
  const now = new Date().toISOString();

  try {
    const payload = await validatePrivyToken().catch(() => null);
    const bookmarkedHyperlogues = await getUserBookmarkedHyperlogues();
    const hyperlogueFlags = await getHyperlogueFlags();

    const postedHyperlogues = await db.query.hyperlogues.findMany({
      columns: rawContentColumns,
      extras: hyperlogueContentExtras,
      where: and(
        titleSearch(query),
        withoutActiveReports(),
        // lte(hyperlogues.insightPublishingDate, now),
        or(
        eq(hyperlogues.status, HyperlogueStatus.EVALUATION_COMPLETE),
        eq(hyperlogues.status, HyperlogueStatus.COMPLETED),
        ),
        // Only include hyperlogues where user is not following the creator
        payload?.sub
          ? not(
              exists(
                db
                  .select()
                  .from(userRelationships)
                  .where(
                    and(
                      eq(userRelationships.followerId, payload.sub),
                      eq(userRelationships.followingId, hyperlogues.userId)
                    )
                  )
              )
            )
          : undefined
      ),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
            displayName: true,
          },
        },
      },
      limit: ITEMS_PER_PAGE,
      offset: (currentPage - 1) * ITEMS_PER_PAGE,
      orderBy: desc(hyperlogues.insightPublishingDate),
    });

    return postedHyperlogues.map(hyperlogue => ({
      ...hyperlogue,
      currentUserId: payload?.sub,
      isBookmarked: bookmarkedHyperlogues.some(bh => bh.id === hyperlogue.id),
      isFlagged: hyperlogueFlags.some(hf => hf.hyperlogueId === hyperlogue.id),
    }));
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch posted hyperlogues.");
  }
}

export async function fetchOpenHyperloguesPages(
  query: string,
  userId?: string
): Promise<PaginationResult> {
  try {
    const now = new Date().toISOString();
    const payload = await validatePrivyToken().catch(() => null);

    const baseConditions = [
      titleSearch(query),
      withoutActiveReports(),
      gt(hyperlogues.submissionDeadline, now),
      ne(hyperlogues.status, HyperlogueStatus.DRAFT),
    ];

    if (payload?.sub) {
      baseConditions.push(
        not(
          exists(
            db
              .select()
              .from(userRelationships)
              .where(
                and(
                  eq(userRelationships.followerId, payload.sub),
                  eq(userRelationships.followingId, hyperlogues.userId)
                )
              )
          )
        )
      );
    }

    const whereCondition = userId
      ? and(...baseConditions, eq(hyperlogues.userId, userId))
      : and(...baseConditions);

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
    throw new Error("Failed to fetch total number of open hyperlogues.");
  }
}

export async function fetchInProgressHyperloguesPages(
  query: string,
  userId?: string
): Promise<PaginationResult> {
  try {
    const now = new Date().toISOString();
    const payload = await validatePrivyToken().catch(() => null);

    const baseConditions = [
      titleSearch(query),
      withoutActiveReports(),
      lte(hyperlogues.submissionDeadline, now),
      gt(hyperlogues.evaluationCompletionDate, now),
      ne(hyperlogues.status, HyperlogueStatus.DRAFT),
    ];

    if (payload?.sub) {
      baseConditions.push(
        not(
          exists(
            db
              .select()
              .from(userRelationships)
              .where(
                and(
                  eq(userRelationships.followerId, payload.sub),
                  eq(userRelationships.followingId, hyperlogues.userId)
                )
              )
          )
        )
      );
    }

    const whereCondition = userId
      ? and(...baseConditions, eq(hyperlogues.userId, userId))
      : and(...baseConditions);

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
    throw new Error("Failed to fetch total number of in-progress hyperlogues.");
  }
}

export async function fetchPostedHyperloguesPages(
  query: string,
  userId?: string
): Promise<PaginationResult> {
  try {
    const now = new Date().toISOString();
    const payload = await validatePrivyToken().catch(() => null);

    const baseConditions = [
      titleSearch(query),
      withoutActiveReports(),
      lte(hyperlogues.insightPublishingDate, now),
      ne(hyperlogues.status, HyperlogueStatus.DRAFT),
    ];

    if (payload?.sub) {
      baseConditions.push(
        not(
          exists(
            db
              .select()
              .from(userRelationships)
              .where(
                and(
                  eq(userRelationships.followerId, payload.sub),
                  eq(userRelationships.followingId, hyperlogues.userId)
                )
              )
          )
        )
      );
    }

    const whereCondition = userId
      ? and(...baseConditions, eq(hyperlogues.userId, userId))
      : and(...baseConditions);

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
    throw new Error("Failed to fetch total number of posted hyperlogues.");
  }
}

export async function fetchFollowingOpenHyperlogues(query: string, currentPage: number) {
  const now = new Date().toISOString();

  try {
    const user = await fetchUser();
    if (!user) return [];

    const bookmarkedHyperlogues = await getUserBookmarkedHyperlogues();
    const hyperlogueFlags = await getHyperlogueFlags();

    const followingOpenHyperlogues = await db.query.hyperlogues.findMany({
      columns: rawContentColumns,
      extras: hyperlogueContentExtras,
      where: and(
        titleSearch(query),
        withoutActiveReports(),
        gt(hyperlogues.submissionDeadline, now),
        eq(hyperlogues.status, HyperlogueStatus.PUBLISHED),
        exists(
          db
            .select()
            .from(userRelationships)
            .where(
              and(
                eq(userRelationships.followerId, user.privyId),
                eq(userRelationships.followingId, hyperlogues.userId)
              )
            )
        )
      ),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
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
      offset: (currentPage - 1) * ITEMS_PER_PAGE,
      orderBy: asc(hyperlogues.submissionDeadline),
    });

    const hyperloguesWithCurrentUser = followingOpenHyperlogues.map(hyperlogue => ({
      ...hyperlogue,
      currentUserId: user.privyId,
    }));

    return hyperloguesWithCurrentUser.map(hyperlogue => ({
      ...hyperlogue,
      isBookmarked: bookmarkedHyperlogues.some(bh => bh.id === hyperlogue.id),
      isFlagged: hyperlogueFlags.some(hf => hf.hyperlogueId === hyperlogue.id),
    }));
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch following open hyperlogues.");
  }
}

export async function fetchFollowingInProgressHyperlogues(
  query: string,
  currentPage: number
) {
  const payload = await validatePrivyToken().catch(() => null);
  if (!payload?.sub) return [];

  const now = new Date().toISOString();

  const bookmarkedHyperlogues = await getUserBookmarkedHyperlogues();
  const hyperlogueFlags = await getHyperlogueFlags();
  try {
    const data =  await db.query.hyperlogues.findMany({
      columns: rawContentColumns,
      extras: hyperlogueContentExtras,
      where: and(
        exists(
          db
            .select()
            .from(userRelationships)
            .where(
              and(
                eq(userRelationships.followerId, payload.sub),
                eq(userRelationships.followingId, hyperlogues.userId)
              )
            )
        ),
        titleSearch(query),
        withoutActiveReports(),
        or(
          eq(hyperlogues.status, HyperlogueStatus.EVALUATING),
          and(
            lte(hyperlogues.submissionDeadline, now),
            gt(hyperlogues.evaluationStartDate, now),
            ne(hyperlogues.status, HyperlogueStatus.DRAFT),
            ne(hyperlogues.status, HyperlogueStatus.CANCELLED),
            ne(hyperlogues.status, HyperlogueStatus.UNPUBLISHED),
            ne(hyperlogues.status, HyperlogueStatus.REJECTED),
            ne(hyperlogues.status, HyperlogueStatus.REFUNDED),
          )
        )
      ),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
            displayName: true,
          },
        },
        submissions: {
          columns: {
            id: true,
            userId: true,
          },
        },
      },
      limit: ITEMS_PER_PAGE,
      offset: (currentPage - 1) * ITEMS_PER_PAGE,
      orderBy: asc(hyperlogues.evaluationCompletionDate),
    });

    // Get user's evaluation pairs to determine evaluation status
    const userEvaluationPairs = payload?.sub ? await db.query.evaluationPairs.findMany({
      where: eq(evaluationPairs.evaluatorId, payload.sub),
      columns: {
        id: true,
        isEvaluated: true,
        hyperlogueId: true,
      },
    }) : [];

    // Helper function to check if user has completed ALL evaluations for a hyperlogue
    const hasCompletedAllEvaluations = (hyperlogueId: string) => {
      const hyperloguePairs = userEvaluationPairs.filter(ep => ep.hyperlogueId === hyperlogueId);
      if (hyperloguePairs.length === 0) return false; // No evaluation pairs assigned
      return hyperloguePairs.every(ep => ep.isEvaluated); // All pairs must be evaluated
    };

    // Add isBookmarked flag to each hyperlogue
    return data.map(hyperlogue => ({
      ...hyperlogue,
      currentUserId: payload?.sub,
      isBookmarked: bookmarkedHyperlogues.some(bh => bh.id === hyperlogue.id),
      isParticipant: hyperlogue.submissions?.some(s => s.userId === payload?.sub),
      isEvaluated: hasCompletedAllEvaluations(hyperlogue.id),
      isFlagged: hyperlogueFlags.some(hf => hf.hyperlogueId === hyperlogue.id),
    }));
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch following in-progress hyperlogues.");
  }
}

export async function fetchFollowingPostedHyperlogues(
  query: string,
  currentPage: number
) {
  const payload = await validatePrivyToken().catch(() => null);
  if (!payload?.sub) return [];

  const now = new Date().toISOString();

  try {
    const bookmarkedHyperlogues = await getUserBookmarkedHyperlogues();
    const hyperlogueFlags = await getHyperlogueFlags();

    const data = await db.query.hyperlogues.findMany({
      columns: rawContentColumns,
      extras: hyperlogueContentExtras,
      where: and(
        exists(
          db
            .select()
            .from(userRelationships)
            .where(
              and(
                eq(userRelationships.followerId, payload.sub),
                eq(userRelationships.followingId, hyperlogues.userId)
              )
            )
        ),
        titleSearch(query),
        withoutActiveReports(),
        // lte(hyperlogues.insightPublishingDate, now),
        or(
          eq(hyperlogues.status, HyperlogueStatus.EVALUATION_COMPLETE),
          eq(hyperlogues.status, HyperlogueStatus.COMPLETED)
        )
      ),
      with: {
        user: {
          columns: {
            privyId: true,
            username: true,
            profilePictureUrl: true,
            firstName: true,
            displayName: true,
          },
        },
        submissions: {
          columns: {
            id: true,
          },
        },
      },
      limit: ITEMS_PER_PAGE,
      offset: (currentPage - 1) * ITEMS_PER_PAGE,
      orderBy: desc(hyperlogues.insightPublishingDate),
    });

    return data.map(hyperlogue => ({
      ...hyperlogue,
      currentUserId: payload?.sub,
      isBookmarked: bookmarkedHyperlogues.some(bh => bh.id === hyperlogue.id),
      isFlagged: hyperlogueFlags.some(hf => hf.hyperlogueId === hyperlogue.id),
    }));
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch following posted hyperlogues.");
  }
}

export async function fetchFollowingOpenHyperloguesPages(
  query: string
): Promise<PaginationResult> {
  const payload = await validatePrivyToken().catch(() => null);
  if (!payload?.sub) return { totalPages: 0, count: 0 };

  const now = new Date().toISOString();

  try {
    const hyperloguesPages = await db
      .select({ count: count() })
      .from(hyperlogues)
      .where(
        and(
          exists(
            db
              .select()
              .from(userRelationships)
              .where(
                and(
                  eq(userRelationships.followerId, payload.sub),
                  eq(userRelationships.followingId, hyperlogues.userId)
                )
              )
          ),
          titleSearch(query),
          withoutActiveReports(),
          gt(hyperlogues.submissionDeadline, now),
          eq(hyperlogues.status, HyperlogueStatus.PUBLISHED)
        )
      );

    return {
      totalPages: Math.ceil(hyperloguesPages[0].count / ITEMS_PER_PAGE),
      count: hyperloguesPages[0].count,
    };
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error(
      "Failed to fetch total number of following open hyperlogues."
    );
  }
}

export async function fetchFollowingInProgressHyperloguesPages(
  query: string
): Promise<PaginationResult> {
  const payload = await validatePrivyToken().catch(() => null);
  if (!payload?.sub) return { totalPages: 0, count: 0 };

  const now = new Date().toISOString();

  try {
    const hyperloguesPages = await db
      .select({ count: count() })
      .from(hyperlogues)
      .where(
        and(
          exists(
            db
              .select()
              .from(userRelationships)
              .where(
                and(
                  eq(userRelationships.followerId, payload.sub),
                  eq(userRelationships.followingId, hyperlogues.userId)
                )
              )
          ),
          titleSearch(query),
          withoutActiveReports(),
          lte(hyperlogues.submissionDeadline, now),
          gt(hyperlogues.evaluationCompletionDate, now),
          eq(hyperlogues.status, HyperlogueStatus.EVALUATING)
        )
      );

    return {
      totalPages: Math.ceil(hyperloguesPages[0].count / ITEMS_PER_PAGE),
      count: hyperloguesPages[0].count,
    };
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error(
      "Failed to fetch total number of following in-progress hyperlogues."
    );
  }
}

export async function fetchFollowingPostedHyperloguesPages(
  query: string
): Promise<PaginationResult> {
  const payload = await validatePrivyToken().catch(() => null);
  if (!payload?.sub) return { totalPages: 0, count: 0 };

  const now = new Date().toISOString();

  try {
    const hyperloguesPages = await db
      .select({ count: count() })
      .from(hyperlogues)
      .where(
        and(
          exists(
            db
              .select()
              .from(userRelationships)
              .where(
                and(
                  eq(userRelationships.followerId, payload.sub),
                  eq(userRelationships.followingId, hyperlogues.userId)
                )
              )
          ),
          titleSearch(query),
          withoutActiveReports(),
          lte(hyperlogues.insightPublishingDate, now),
          ne(hyperlogues.status, HyperlogueStatus.DRAFT)
        )
      );

    return {
      totalPages: Math.ceil(hyperloguesPages[0].count / ITEMS_PER_PAGE),
      count: hyperloguesPages[0].count,
    };
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error(
      "Failed to fetch total number of following posted hyperlogues."
    );
  }
}
