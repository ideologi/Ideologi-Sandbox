"use server";

import { db } from "@/db";
import { eq, and } from "drizzle-orm";
import { userSocialLinks } from "@/db/schema";
import { validatePrivyToken } from "@/app/lib/server/utils";

export type SocialLinkPlatform = 
  | 'twitter'
  | 'linkedin'
  | 'facebook'
  | 'instagram'
  | 'telegram'
  | 'discord'
  | 'farcaster'
  | 'bluesky';

export interface SocialLink {
  id: string;
  platform: SocialLinkPlatform;
  url: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocialLinksRecord {
  [key: string]: string;
}

/**
 * Get social links for a user in the new normalized format
 */
export async function getUserSocialLinks(userId: string): Promise<SocialLink[]> {
  try {
    const links = await db.query.userSocialLinks.findMany({
      where: eq(userSocialLinks.userId, userId),
      orderBy: (userSocialLinks, { asc }) => [asc(userSocialLinks.platform)],
    });

    return links.map(link => ({
      id: link.id,
      platform: link.platform as SocialLinkPlatform,
      url: link.url,
      createdAt: link.createdAt,
      updatedAt: link.updatedAt,
    }));
  } catch (error) {
    console.error("Error fetching user social links:", error);
    return [];
  }
}

/**
 * Get social links as a key-value record (for backward compatibility)
 */
export async function getUserSocialLinksRecord(userId: string): Promise<SocialLinksRecord> {
  try {
    const links = await getUserSocialLinks(userId);
    const record: SocialLinksRecord = {};
    
    links.forEach(link => {
      record[link.platform] = link.url;
    });
    
    return record;
  } catch (error) {
    console.error("Error fetching user social links record:", error);
    return {};
  }
}

/**
 * Update or create a social link for a user
 */
export async function upsertSocialLink(
  userId: string,
  platform: SocialLinkPlatform,
  url: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Validate the current user has permission
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return { success: false, error: "No valid user session." };
    }

    // Only allow users to update their own social links (or admins)
    if (payload.sub !== userId) {
      // TODO: Add admin role check here if needed
      return { success: false, error: "Unauthorized to update social links for this user." };
    }

    // Validate URL format
    if (!isValidUrl(url)) {
      return { success: false, error: "Invalid URL format." };
    }

    const normalizedUrl = normalizeUrl(url);

    // Upsert the social link
    await db
      .insert(userSocialLinks)
      .values({
        userId,
        platform,
        url: normalizedUrl,
      })
      .onConflictDoUpdate({
        target: [userSocialLinks.userId, userSocialLinks.platform],
        set: {
          url: normalizedUrl,
          updatedAt: new Date().toISOString(),
        },
      });

    return { success: true };
  } catch (error) {
    console.error("Error upserting social link:", error);
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Delete a social link for a user
 */
export async function deleteSocialLink(
  userId: string,
  platform: SocialLinkPlatform
): Promise<{ success: boolean; error?: string }> {
  try {
    // Validate the current user has permission
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return { success: false, error: "No valid user session." };
    }

    // Only allow users to delete their own social links (or admins)
    if (payload.sub !== userId) {
      // TODO: Add admin role check here if needed
      return { success: false, error: "Unauthorized to delete social links for this user." };
    }

    await db
      .delete(userSocialLinks)
      .where(
        and(
          eq(userSocialLinks.userId, userId),
          eq(userSocialLinks.platform, platform)
        )
      );

    return { success: true };
  } catch (error) {
    console.error("Error deleting social link:", error);
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Update multiple social links at once
 */
export async function updateUserSocialLinks(
  userId: string,
  socialLinks: Record<string, string>
): Promise<{ success: boolean; error?: string }> {
  try {
    // Validate the current user has permission
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return { success: false, error: "No valid user session." };
    }

    // Only allow users to update their own social links (or admins)
    if (payload.sub !== userId) {
      // TODO: Add admin role check here if needed
      return { success: false, error: "Unauthorized to update social links for this user." };
    }

    // Validate and process each social link
    const validPlatforms: SocialLinkPlatform[] = [
      'twitter', 'linkedin', 'facebook', 'instagram', 
      'telegram', 'discord', 'farcaster', 'bluesky'
    ];

    const linksToUpsert: Array<{ platform: SocialLinkPlatform; url: string }> = [];
    const platformsToDelete: SocialLinkPlatform[] = [];

    for (const [platform, url] of Object.entries(socialLinks)) {
      // Check if platform is valid
      if (!validPlatforms.includes(platform as SocialLinkPlatform)) {
        console.warn(`Invalid platform: ${platform}, skipping`);
        continue;
      }

      const platformKey = platform as SocialLinkPlatform;

      // If URL is empty, mark for deletion
      if (!url || !url.trim()) {
        platformsToDelete.push(platformKey);
        continue;
      }

      // Validate URL
      if (!isValidUrl(url)) {
        console.warn(`Invalid URL for platform ${platform}: ${url}, skipping`);
        continue;
      }

      linksToUpsert.push({
        platform: platformKey,
        url: normalizeUrl(url),
      });
    }

    // Delete empty platforms
    for (const platform of platformsToDelete) {
      await deleteSocialLink(userId, platform);
    }

    // Upsert valid platforms
    for (const { platform, url } of linksToUpsert) {
      await upsertSocialLink(userId, platform, url);
    }

    return { success: true };
  } catch (error) {
    console.error("Error updating user social links:", error);
    return { success: false, error: (error as Error).message };
  }
}

// Utility functions
function isValidUrl(url: string): boolean {
  try {
    if (!url || typeof url !== "string") return false;
    
    url = url.trim();
    if (!url) return false;

    // Allow URLs with or without protocol
    if (url.startsWith("http://") || url.startsWith("https://")) {
      new URL(url);
      return true;
    } else {
      // Try to parse as URL with https prefix
      new URL(`https://${url}`);
      return url.includes(".");
    }
  } catch {
    return false;
  }
}

function normalizeUrl(url: string): string {
  url = url.trim();
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    return `https://${url}`;
  }
  return url;
}