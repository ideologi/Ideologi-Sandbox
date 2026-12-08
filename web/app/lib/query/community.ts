"use server";

import { db } from "@/db";
import { eq, and, or, count } from "drizzle-orm";
import { userRelationships, submissions } from "@/db/schema";

// Get user's connections (mutual followers)
export async function getUserConnections(userId: string) {
  // First, get all users who the current user follows
  const following = await db.query.userRelationships.findMany({
    where: eq(userRelationships.followerId, userId),
    with: {
      following: {
        columns: {
          privyId: true,
          username: true,
          firstName: true,
          lastName: true,
          displayName: true,
          profilePictureUrl: true,
          bio: true,
          createdAt: true,
        },
      },
    },
  });

  // Then, get all users who follow the current user
  const followers = await db.query.userRelationships.findMany({
    where: eq(userRelationships.followingId, userId),
    with: {
      follower: {
        columns: {
          privyId: true,
          username: true,
          firstName: true,
          lastName: true,
          displayName: true,
          profilePictureUrl: true,
          bio: true,
          createdAt: true,
        },
      },
    },
  });

  // Find mutual followers (connections) and get insights count
  const connectionsWithInsights = await Promise.all(
    following
      .filter((f) =>
        followers.some((follower) => follower.followerId === f.followingId)
      )
      .map(async (f) => {
        // Get insights count
        const insightsResult = await db
          .select({ count: count() })
          .from(submissions)
          .where(eq(submissions.userId, f.following.privyId));

        const insightsCount = insightsResult[0]?.count || 0;

        // Find the corresponding follower relationship to get connection date
        const mutualFollower = followers.find(
          (follower) => follower.followerId === f.followingId
        );

        // Connection date is the later of the two follow dates
        const connectionDate = f.createdAt > mutualFollower!.createdAt ? f.createdAt : mutualFollower!.createdAt;

        return {
          user: {
            ...f.following,
            insights: insightsCount,
          },
          createdAt: connectionDate, // Use connection date (when mutual following was established)
        };
      })
  );

  return connectionsWithInsights;
}

// Get users that the current user is following
export async function getUserFollowing(userId: string) {
  const following = await db.query.userRelationships.findMany({
    where: eq(userRelationships.followerId, userId),
    with: {
      following: {
        columns: {
          privyId: true,
          username: true,
          firstName: true,
          lastName: true,
          displayName: true,
          profilePictureUrl: true,
          bio: true,
          createdAt: true,
        },
      },
    },
  });

  // Get insights count for each user
  const followingWithInsights = await Promise.all(
    following.map(async (f) => {
      // Get insights count
      const insightsResult = await db
        .select({ count: count() })
        .from(submissions)
        .where(eq(submissions.userId, f.following.privyId));

      const insightsCount = insightsResult[0]?.count || 0;

      return {
        user: {
          ...f.following,
          insights: insightsCount,
        },
        createdAt: f.createdAt, // When current user started following them
      };
    })
  );

  return followingWithInsights;
}

// Check if user A follows user B
export async function checkIfFollowing(
  followerUserId: string,
  followingUserId: string
) {
  const relationship = await db.query.userRelationships.findFirst({
    where: and(
      eq(userRelationships.followerId, followerUserId),
      eq(userRelationships.followingId, followingUserId)
    ),
  });
  return !!relationship;
}

// Check if two users are connected (mutual followers)
export async function checkIfConnected(userAId: string, userBId: string) {
  const relationships = await db.query.userRelationships.findMany({
    where: or(
      and(
        eq(userRelationships.followerId, userAId),
        eq(userRelationships.followingId, userBId)
      ),
      and(
        eq(userRelationships.followerId, userBId),
        eq(userRelationships.followingId, userAId)
      )
    ),
  });
  return relationships.length === 2; // Both users follow each other
}
