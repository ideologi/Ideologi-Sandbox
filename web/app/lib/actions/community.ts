"use server";

import { db } from "@/db";
import { eq, and } from "drizzle-orm";
import { userRelationships } from "@/db/schema";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { revalidatePath } from "next/cache";

export async function followUser(targetUserId: string) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return { success: false, error: "Not authenticated" };
    }

    // Check if already following
    const existingRelationship = await db.query.userRelationships.findFirst({
      where: and(
        eq(userRelationships.followerId, payload.sub),
        eq(userRelationships.followingId, targetUserId)
      ),
    });

    if (existingRelationship) {
      return { success: false, error: "Already following this user" };
    }

    // Create new follow relationship
    await db.insert(userRelationships).values({
      followerId: payload.sub,
      followingId: targetUserId,
    });

    revalidatePath("/community");
    revalidatePath(`/profile/${targetUserId}`);

    return { success: true };
  } catch (error) {
    console.error("Error following user:", error);
    return { success: false, error: "Failed to follow user" };
  }
}

export async function unfollowUser(targetUserId: string) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return { success: false, error: "Not authenticated" };
    }

    // Remove the follow relationship
    await db
      .delete(userRelationships)
      .where(
        and(
          eq(userRelationships.followerId, payload.sub),
          eq(userRelationships.followingId, targetUserId)
        )
      );

    revalidatePath("/community");
    revalidatePath(`/profile/${targetUserId}`);

    return { success: true };
  } catch (error) {
    console.error("Error unfollowing user:", error);
    return { success: false, error: "Failed to unfollow user" };
  }
}

// Get relationship status between current user and target user
export async function getConnectionStatus(targetUserId: string) {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return { status: "not_authenticated" };
    }

    const [following, follower] = await Promise.all([
      db.query.userRelationships.findFirst({
        where: and(
          eq(userRelationships.followerId, payload.sub),
          eq(userRelationships.followingId, targetUserId)
        ),
      }),
      db.query.userRelationships.findFirst({
        where: and(
          eq(userRelationships.followerId, targetUserId),
          eq(userRelationships.followingId, payload.sub)
        ),
      }),
    ]);

    if (following && follower) {
      return { status: "connected" }; // Mutual followers = connected
    } else if (following) {
      return { status: "following" };
    } else if (follower) {
      return { status: "follower" };
    }

    return { status: "none" };
  } catch (error) {
    console.error("Error getting connection status:", error);
    return { status: "error" };
  }
}
