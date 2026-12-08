"use server";

import { db } from "@/db";
import { eq, or, desc } from "drizzle-orm";
import { users } from "@/db/schema";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { validateAdminAccess } from "@/app/lib/server/utils";
import { DBUser } from "@/app/types/user";
import { hyperlogues } from "@/db/schema";
import { submissions } from "@/db/schema";
import { getConnectionStatus } from "@/app/lib/actions/community";
import { HyperlogueCategory, HyperlogueStatus } from "@/app/lib/constants";
import { getUserSocialLinksRecord } from "@/app/lib/query/socialLinks";
import { getUserByPrivyId } from "@/app/lib/db/user-helpers";
import { decrypt } from "@/app/lib/utils/encryption";
import { redactText } from "@/app/lib/server/redaction";

// Export the inferred type
export type fetchedUserType = Awaited<ReturnType<typeof fetchUser>>;

function convertNullToUndefined<T>(value: T | null): T | undefined {
  return value === null ? undefined : value;
}

// Helper function to get social links from the new normalized table
async function getSocialLinksForUser(userId: string): Promise<Record<string, string> | null> {
  try {
    const normalizedLinks = await getUserSocialLinksRecord(userId);
    if (normalizedLinks && Object.keys(normalizedLinks).length > 0) {
      return normalizedLinks;
    }
    return null;
  } catch (error) {
    console.error("Error getting social links for user:", error);
    return null;
  }
}

export async function fetchUser(userId?: string) {
  try {
    const payload = await validatePrivyToken();

    if (!payload.sub) {
      throw new Error("Failed to fetch payload.");
    }

    // Check if user is admin using contract-based roles
    const { isAuthorized: isAdmin } = await validateAdminAccess();

    // If userId is provided and user is admin, fetch that specific user
    if (userId && isAdmin) {
      const user = await getUserByPrivyId(userId);

      if (!user) return null;

      // Get social links from the new normalized table
      const socialLinks = await getSocialLinksForUser(user.privyId);

      return {
        ...user,
        socialLinks,
      } as DBUser;
    }

    // Otherwise fetch the current user
    const user = await getUserByPrivyId(payload.sub);

    if (!user) return null;

    // Get social links from the new normalized table
    const socialLinks = await getSocialLinksForUser(user.privyId);

    return {
      ...user,
      socialLinks,
    } as DBUser;
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch user.");
  }
}

export async function getCurrentUserProfile() {
  try {
    const payload = await validatePrivyToken();

    if (!payload.sub) {
      throw new Error("Failed to fetch payload.");
    }

    const user = await getUserByPrivyId(payload.sub);

    if (!user) return null;

    // Get social links from the new normalized table
    const socialLinks = await getSocialLinksForUser(user.privyId);

    return {
      ...user,
      socialLinks,
    } as DBUser;
  } catch (error) {
    console.error("Database Error:", error);
    throw new Error("Failed to fetch current user profile.");
  }
}

export async function getPublicUserProfile(identifier: string) {
  const user = await db.query.users.findFirst({
    where: or(eq(users.privyId, identifier), eq(users.username, identifier)),
    columns: {
      privyId: true,
      username: true,
      firstName: true,
      lastName: true,
      displayName: true,
      bio: true,
      location: true,
      profilePictureUrl: true,
      timezone: true,
    },
  });

  if (!user) return null;

  // Get social links from the new normalized table
  const socialLinks = await getSocialLinksForUser(user.privyId);

  return {
    ...user,
    location: user.location ? decrypt(user.location) : null,
    timezone: user.timezone ? decrypt(user.timezone) : null,
    socialLinks,
  };
}

export async function getUserInitiatedHyperlogues(userId: string) {
  const userHyperlogues = await db.query.hyperlogues.findMany({
    where: eq(hyperlogues.userId, userId),
    orderBy: desc(hyperlogues.createdAt),
    with: {
      submissions: {
        columns: {
          id: true,
        },
      },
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

  return userHyperlogues.map((hl) => ({
    id: hl.id,
    title: redactText(hl.title, hl.moderationStatus),
    status: hl.status as HyperlogueStatus,
    participantCount: hl.submissions.length,
    payoutAmount: convertNullToUndefined(
      hl.payoutAmount ? Number(hl.payoutAmount) : null
    ),
    payoutTokenSymbol: convertNullToUndefined(hl.payoutTokenSymbol),
    submissionDeadline: convertNullToUndefined(hl.submissionDeadline),
    hyperlogueType: hl.hyperlogueType as HyperlogueCategory,
    user: {
      privyId: hl.user.privyId,
      username: hl.user.username,
      firstName: hl.user.firstName,
      lastName: hl.user.lastName,
      profilePictureUrl: hl.user.profilePictureUrl,
      displayName: hl.user.displayName,
    },
  }));
}

export async function getUserParticipatedHyperlogues(userId: string) {
  // Get current user's ID if authenticated
  const currentUserId = userId;

  // If not authenticated, return empty array
  if (!currentUserId) {
    return [];
  }

  // If viewing another user's profile, check connection status
  if (currentUserId !== userId) {
    const connectionStatus = await getConnectionStatus(userId);
    // Only show participated hyperlogues if users are connected
    if (connectionStatus.status !== "connected") {
      return [];
    }
  }

  const userSubmissions = await db.query.submissions.findMany({
    where: eq(submissions.userId, userId),
    orderBy: desc(submissions.createdAt),
    columns: {
      id: true,
    },
    with: {
      hyperlogue: {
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
            columns: {
              id: true,
            },
          },
        },
      },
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

  return userSubmissions.map((sub) => ({
    id: sub.hyperlogue.id,
    title: redactText(sub.hyperlogue.title, sub.hyperlogue.moderationStatus),
    status: sub.hyperlogue.status as HyperlogueStatus,
    participantCount: sub.hyperlogue.submissions.length,
    payoutAmount: convertNullToUndefined(
      sub.hyperlogue.payoutAmount ? Number(sub.hyperlogue.payoutAmount) : null
    ),
    payoutTokenSymbol: convertNullToUndefined(
      sub.hyperlogue.payoutTokenSymbol
    ),
    submissionDeadline: convertNullToUndefined(
      sub.hyperlogue.submissionDeadline
    ),
    user: {
      privyId: sub.hyperlogue.user.privyId,
      username: sub.hyperlogue.user.username,
      firstName: sub.hyperlogue.user.firstName,
      lastName: sub.hyperlogue.user.lastName,
      profilePictureUrl: sub.hyperlogue.user.profilePictureUrl,
      displayName: sub.hyperlogue.user.displayName,
    },
  }));
}

// Get user's draft hyperlogues for the copy functionality
export async function getUserDraftHyperlogues(userId: string) {
  const userDraftHyperlogues = await db.query.hyperlogues.findMany({
    where: eq(hyperlogues.userId, userId),
    columns: {
      id: true,
      title: true,
      description: true,
      moderationStatus: true,
      status: true,
      minParticipants: true,
      matchesToEvaluate: true,
      payoutAmount: true,
      payoutTokenSymbol: true,
      submissionDeadline: true,
      // Financial fields
      hyperlogueType: true,
      agencyFeePercentage: true,
      initiatorContribution: true,
      participationContributionMinimum: true,
      // Token Exchange specific fields
      participationToken: true,
      participationTokenDecimals: true,
      participationTokenSymbol: true,
      participationContributionAmount: true,
      initiatorToken: true,
      initiatorTokenDecimals: true,
      initiatorTokenSymbol: true,
    },
    with: {
      submissions: {
        columns: {
          id: true,
        },
      },
    },
    orderBy: (hyperlogues, { desc }) => [desc(hyperlogues.createdAt)],
  });

  return userDraftHyperlogues
    .filter(hl => hl.status === HyperlogueStatus.DRAFT || hl.status === HyperlogueStatus.UNPUBLISHED)
    .map((hl) => ({
      id: hl.id,
      title: redactText(hl.title, hl.moderationStatus),
      description: redactText(hl.description, hl.moderationStatus),
      status: hl.status as HyperlogueStatus,
      minParticipants: hl.minParticipants,
      matchesToEvaluate: hl.matchesToEvaluate,
      participantCount: hl.submissions.length,
      payoutAmount: convertNullToUndefined(
        hl.payoutAmount ? Number(hl.payoutAmount) : null
      ),
      payoutTokenSymbol: convertNullToUndefined(hl.payoutTokenSymbol),
      submissionDeadline: convertNullToUndefined(hl.submissionDeadline),
      // Financial fields
      hyperlogueType: convertNullToUndefined(hl.hyperlogueType),
      agencyFeePercentage: convertNullToUndefined(hl.agencyFeePercentage),
      initiatorContribution: convertNullToUndefined(hl.initiatorContribution),
      participationContributionMinimum: convertNullToUndefined(hl.participationContributionMinimum),
      // Token Exchange specific fields
      participationToken: convertNullToUndefined(hl.participationToken),
      participationTokenDecimals: convertNullToUndefined(hl.participationTokenDecimals),
      participationTokenSymbol: convertNullToUndefined(hl.participationTokenSymbol),
      participationContributionAmount: convertNullToUndefined(hl.participationContributionAmount),
      initiatorToken: convertNullToUndefined(hl.initiatorToken),
      initiatorTokenDecimals: convertNullToUndefined(hl.initiatorTokenDecimals),
      initiatorTokenSymbol: convertNullToUndefined(hl.initiatorTokenSymbol),
    }));
}
