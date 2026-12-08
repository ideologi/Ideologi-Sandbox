import { db } from "@/db";
import { hyperlogueBookmarks, insightBookmarks, hyperlogues, users, submissions } from "@/db/schema";
import { eq, and, or, lte, isNull } from "drizzle-orm";
import { fetchUser } from "../data";
import { redactedColumn } from "@/app/lib/server/redaction";

export async function getUserBookmarkedHyperlogues() {
  try {
    const user = await fetchUser();
    if (!user) return [];
    const userId = user.privyId;
    // Using a JOIN operation to get bookmarks with related hyperlogue and user data
    const bookmarkedHyperlogues = await db
      .select({
        id: hyperlogues.id,
        title: redactedColumn<string>(hyperlogues.title, hyperlogues.moderationStatus),
        moderationStatus: hyperlogues.moderationStatus,
        status: hyperlogues.status,
        participantCount: hyperlogues.participantCount,
        payoutAmount: hyperlogues.payoutAmount,
        payoutTokenSymbol: hyperlogues.payoutTokenSymbol,
        submissionDeadline: hyperlogues.submissionDeadline,
        evaluationCompletionDate: hyperlogues.evaluationCompletionDate,
        user: {
          privyId: users.privyId,
          username: users.username,
          firstName: users.firstName,
          lastName: users.lastName,
          profilePictureUrl: users.profilePictureUrl
        }
      })
      .from(hyperlogueBookmarks)
      .innerJoin(hyperlogues, eq(hyperlogueBookmarks.hyperlogueId, hyperlogues.id))
      .innerJoin(users, eq(hyperlogues.userId, users.privyId))
      .where(eq(hyperlogueBookmarks.userId, userId))
      .orderBy(hyperlogueBookmarks.createdAt)
      .limit(10) // Pagination limit
      // .offset((page - 1) * 10); // Pagination offset

    return bookmarkedHyperlogues;
  } catch (error) {
    console.error("Error fetching bookmarked hyperlogues:", error);
    return [];
  }
}

export async function getUserBookmarkedInsights() {
  try {
    const user = await fetchUser();
    if (!user) return [];
    const userId = user.privyId;
    
    // Get bookmarked insights with related submission, hyperlogue, and user data
    // Only show insights if results have been posted (insightPublishingDate has passed)
    const now = new Date().toISOString();
    
    const bookmarkedInsights = await db
      .select({
        id: submissions.id,
        title: redactedColumn<string | null>(submissions.title, submissions.moderationStatus),
        description: redactedColumn<string | null>(submissions.description, submissions.moderationStatus),
        moderationStatus: submissions.moderationStatus,
        mindshare: submissions.mindshare,
        rewardAmount: submissions.rewardAmount,
        createdAt: submissions.createdAt,
        bookmarkedAt: insightBookmarks.createdAt,
        hyperlogue: {
          id: hyperlogues.id,
          title: redactedColumn<string>(hyperlogues.title, hyperlogues.moderationStatus),
          moderationStatus: hyperlogues.moderationStatus,
          status: hyperlogues.status,
          payoutTokenSymbol: hyperlogues.payoutTokenSymbol,
          insightPublishingDate: hyperlogues.insightPublishingDate,
        },
        user: {
          privyId: users.privyId,
          username: users.username,
          firstName: users.firstName,
          lastName: users.lastName,
          displayName: users.displayName,
          profilePictureUrl: users.profilePictureUrl
        }
      })
      .from(insightBookmarks)
      .innerJoin(submissions, eq(insightBookmarks.submissionId, submissions.id))
      .innerJoin(hyperlogues, eq(submissions.hyperlogueId, hyperlogues.id))
      .innerJoin(users, eq(submissions.userId, users.privyId))
      .where(
        and(
          eq(insightBookmarks.userId, userId),
          // Only show insights if results have been posted
          or(
            lte(hyperlogues.insightPublishingDate, now), // Results have been published
            isNull(hyperlogues.insightPublishingDate)    // No publishing date set (fallback)
          )
        )
      )
      .orderBy(insightBookmarks.createdAt)
      .limit(10);

    return bookmarkedInsights;
  } catch (error) {
    console.error("Error fetching bookmarked insights:", error);
    return [];
  }
}

export async function getAllUserBookmarks() {
  try {
    const [hyperlogues, insights] = await Promise.all([
      getUserBookmarkedHyperlogues(),
      getUserBookmarkedInsights()
    ]);

    // Combine and sort by bookmark date
    const allBookmarks = [
      ...hyperlogues.map(item => ({ ...item, type: 'hyperlogue' as const })),
      ...insights.map(item => ({ ...item, type: 'insight' as const }))
    ].sort((a, b) => {
      const dateA = 'bookmarkedAt' in a ? new Date(a.bookmarkedAt).getTime() : Date.now();
      const dateB = 'bookmarkedAt' in b ? new Date(b.bookmarkedAt).getTime() : Date.now();
      return dateB - dateA; // Most recent first
    });

    return allBookmarks;
  } catch (error) {
    console.error("Error fetching all bookmarks:", error);
    return [];
  }
}
