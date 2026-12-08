"use server";

import { db } from "@/db";
import { eq, and, desc } from "drizzle-orm";
import { users, notifications } from "@/db/schema";
import { cookies } from "next/headers";
import { decrypt } from "../session";
import { getUserByPrivyId } from "@/app/lib/db/user-helpers";

/**
 * Safe user data type for client exposure
 * Only includes non-sensitive fields that are safe to return to clients
 * Excludes: role, status, tokenExchangeWhitelisted, email (unless needed)
 */
export type PublicUser = {
  privyId: string; // User identifier needed for client-side API calls
  username: string | null;
  email: string | null; // User's own email is safe to expose
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  profilePictureUrl: string | null;
  bio: string | null;
  location: string | null;
  timezone: string | null;
  walletAddress: string | null; // User's own wallet address is safe to expose
  createdAt: string;
  updatedAt: string | null;
};

/**
 * Get current authenticated user
 */
export async function fetchUser() {
  try {
    const token = (await cookies()).get("privy-token")?.value;

    if (!token) {
      console.log("[fetchUser] No token found in cookies");
      throw new Error("Failed to fetch token.");
    }

    const payload = await decrypt(token);

    if (!payload.sub) {
      console.log("[fetchUser] No sub found in payload");
      throw new Error("Failed to fetch payload.");
    }

    // Use encryption-aware helper that automatically decrypts sensitive fields
    const fetchedUser = await getUserByPrivyId(payload.sub);

    if (!fetchedUser) {
      console.log(`[fetchUser] User with privyId ${payload.sub} not found in database`);
      // Return null to indicate user not found (not an error)
      return null;
    }

    return fetchedUser;
  } catch (error) {
    console.error("[fetchUser] Database Error:", error instanceof Error ? error.message : "Unknown error");
    // Check if this is an auth/token error vs database error
    if (error instanceof Error && error.message && (error.message.includes("token") || error.message.includes("payload"))) {
      throw new Error("Authentication failed");
    }
    throw new Error("Database error occurred");
  }
}

/**
 * Like fetchUser(), but for pages and queries that are valid for BOTH
 * authenticated and anonymous visitors (e.g. the public hyperlogue list and
 * detail screens).
 *
 * Returns the current user, or null when there is simply no valid session —
 * which is an expected, non-error state for a logged-out visitor. Crucially, it
 * does NOT swallow real failures: a genuine error (e.g. a database problem in
 * getUserByPrivyId) propagates so it is never silently suppressed. This is the
 * deliberate alternative to `fetchUser().catch(() => null)`, which would hide
 * every error indiscriminately.
 */
export async function fetchOptionalUser() {
  const token = (await cookies()).get("privy-token")?.value;
  // No cookie => anonymous visitor. Expected, not an error.
  if (!token) {
    return null;
  }

  // A missing/expired/tampered token is treated as anonymous for public
  // screens rather than a hard failure. decrypt() throwing here means the
  // session is not usable, not that the system is broken.
  let payload: Awaited<ReturnType<typeof decrypt>> | null = null;
  try {
    payload = await decrypt(token);
  } catch {
    return null;
  }

  if (!payload?.sub) {
    return null;
  }

  // Intentionally NOT wrapped in try/catch: a database error here is a real
  // failure and must propagate to the caller instead of masquerading as a
  // logged-out visitor.
  const user = await getUserByPrivyId(payload.sub);
  return user ?? null;
}

/**
 * Get current user's unread notifications
 */
export async function getUnreadNotifications() {
  const token = (await cookies()).get("privy-token")?.value;
  if (!token) return null;

  const payload = await decrypt(token);

  if (!payload.sub) return null;

  return await db
    .select()
    .from(notifications)
    .where(
      and(eq(notifications.userId, payload.sub), eq(notifications.read, false)),
    )
    .orderBy(desc(notifications.createdAt))
    .execute();
}

/**
 * Get current authenticated user with only safe public fields
 * This should be used for client-facing APIs to avoid exposing sensitive data
 */
export async function fetchPublicUser(): Promise<PublicUser | null> {
  try {
    const user = await fetchUser();
    
    if (!user) {
      return null;
    }

    // Map to safe public fields only - exclude sensitive admin fields
    return {
      privyId: user.privyId, // User identifier needed for client-side API calls
      username: user.username,
      email: user.email, // User's own email is safe to expose
      firstName: user.firstName,
      lastName: user.lastName,
      displayName: user.displayName,
      profilePictureUrl: user.profilePictureUrl,
      bio: user.bio,
      location: user.location,
      timezone: user.timezone,
      walletAddress: user.walletAddress,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  } catch (error) {
    console.error("[fetchPublicUser] Error:", error instanceof Error ? error.message : "Unknown error");
    throw error; // Re-throw to maintain error handling behavior
  }
}

/**
 * Get current user from token - helper function
 */
export async function getCurrentUser() {
  const token = (await cookies()).get("privy-token")?.value;
  if (!token) throw new Error("Failed to fetch token.");

  const payload = await decrypt(token);
  if (!payload.sub) throw new Error("Failed to fetch payload.");

  return { privyId: payload.sub };
}
