"use server";

import { env } from "@/env";

import { AsyncLocalStorage } from "async_hooks";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

import { decrypt } from "@/app/lib/session";
import { JWTPayload } from "jose";
import { getCsrfHeaders } from "../client/csrf";
import { db } from "@/db";
import { getUserPermissions, hasRole, ROLES } from "@/app/lib/server/contract-roles";
import { getUserByPrivyId } from "@/app/lib/db/user-helpers";
import { isDbRole, type DbRole } from "@/app/lib/admin-roles";
import { assertAccountUsable } from "@/app/lib/auth/account-status";

type TrustedPIIAccessContext = {
  source: "cron";
  route: string;
};

const trustedPIIAccessContext = new AsyncLocalStorage<TrustedPIIAccessContext>();

/**
 * Validates Privy token and returns the payload
 * @throws Error if token is invalid or missing
 */
export async function validatePrivyToken(): Promise<JWTPayload> {
  try {
    const token = (await cookies()).get("privy-token")?.value;

    if (!token) {
      throw new Error("No authentication token found");
    }

    const payload = await decrypt(token);

    if (!payload.sub) {
      throw new Error("Failed to fetch payload.");
    }

    return payload;
  } catch (error) {
    console.error("Privy Token Validation Error:", error instanceof Error ? error.message : "Unknown error");

    // Provide more specific error messages
    if (error instanceof Error) {
      if (error.message.includes("JWTExpired")) {
        throw new Error("Authentication token has expired");
      }
      if (error.message.includes("JWTInvalid")) {
        throw new Error("Authentication token is invalid");
      }
    }

    throw new Error("Failed to validate authentication token");
  }
}

export async function addPrivyUserRoleMetadata(userDid: string, role: string) {
  const privyAppId = env.NEXT_PUBLIC_PRIVY_APP_ID;
  const privyAppSecret = env.PRIVY_APP_SECRET;

  if (!privyAppId || !privyAppSecret) {
    throw new Error("Missing Privy credentials");
  }

  const headers = new Headers({
    "Content-Type": "application/json",
    Authorization: `Basic ${Buffer.from(
      `${privyAppId}:${privyAppSecret}`
    ).toString("base64")}`,
    "privy-app-id": privyAppId,
  });

  const response = await fetch(
    `${env.PRIVY_API_URL}/v1/users/${userDid}/custom_metadata`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        custom_metadata: { role },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to update user role: ${response.statusText}`);
  }

  return response.json();
}

export async function setRoleCookie(role: string) {
  // Save role in cookie if user is admin or superadmin

  const roleToken = await new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h") // Token expires in 24 hours
    .sign(new TextEncoder().encode(env.AUTH_SECRET));

  // Set secure cookie with role token
  (await cookies()).set("user-role", roleToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 24, // 24 hours in seconds
    path: "/",
  });
}

/**
 * Validate admin access using DB-based roles.
 * Checks the user's `role` column in the database.
 */
export async function validateAdminAccess(): Promise<{
  isAuthorized: boolean;
  dbRole?: DbRole;
  walletAddress?: string;
  error?: string;
}> {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return { isAuthorized: false, error: "No valid user session" };
    }

    const user = await getUserByPrivyId(payload.sub!);

    if (!user?.walletAddress) {
      return { isAuthorized: false, error: "User wallet address not found" };
    }

    assertAccountUsable(user);

    if (!isDbRole(user.role)) {
      return { isAuthorized: false, error: "Unauthorized - no admin permissions" };
    }

    return {
      isAuthorized: true,
      dbRole: user.role,
      walletAddress: user.walletAddress,
    };
  } catch (error) {
    console.error("Error validating admin access:", error);
    return {
      isAuthorized: false,
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}

/**
 * Check if current user has moderator permissions.
 * Requires both DB moderator role (or higher) AND on-chain moderator role
 * since moderator actions involve smart contract calls.
 */
export async function validateModeratorAccess(): Promise<{
  isAuthorized: boolean;
  walletAddress?: string;
  error?: string;
}> {
  try {
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return { isAuthorized: false, error: "No valid user session" };
    }

    const user = await getUserByPrivyId(payload.sub!);

    if (!user?.walletAddress) {
      return { isAuthorized: false, error: "User wallet address not found" };
    }

    assertAccountUsable(user);

    // Must have DB role of moderator or higher
    if (!isDbRole(user.role)) {
      return { isAuthorized: false, error: "Unauthorized - no admin permissions" };
    }

    // Also verify on-chain moderator role (needed for contract calls)
    const isModerator = await hasRole(user.walletAddress, ROLES.MODERATOR_ROLE);

    if (!isModerator) {
      return { isAuthorized: false, error: "Unauthorized - no on-chain moderator permissions" };
    }

    return {
      isAuthorized: true,
      walletAddress: user.walletAddress
    };
  } catch (error) {
    console.error("Error validating moderator access:", error);
    return {
      isAuthorized: false,
      error: error instanceof Error ? error.message : "Unknown error"
    };
  }
}

/**
 * SECURITY UTILITY: Validates that code is running in server context
 *
 * This function provides runtime validation that sensitive operations
 * are only executed on the server side, preventing accidental client-side
 * execution that could lead to PII leakage.
 *
 * @throws Error if called from client context
 */
export async function validateServerContext(): Promise<void> {
  // Check 1: Ensure we're not in browser environment
  if (typeof window !== 'undefined') {
    throw new Error('SECURITY VIOLATION: Function can only be called from server context');
  }

  // Check 2: Ensure we have Node.js specific globals
  if (typeof process === 'undefined' || !process.env) {
    throw new Error('SECURITY VIOLATION: Invalid server environment detected');
  }

  // Check 3: Ensure we're in a server runtime (not Edge Runtime in this case)
  // This helps prevent accidental usage in Edge functions where behavior might differ
  if (typeof global === 'undefined') {
    throw new Error('SECURITY VIOLATION: Server context validation failed');
  }
}

/**
 * Runs a server-side operation under an already authenticated trusted context.
 *
 * This is intended for internal jobs such as cron routes after they have
 * validated their shared secret. User-facing requests should continue to rely
 * on validatePrivyToken().
 */
export async function withTrustedPIIAccess<T>(
  context: TrustedPIIAccessContext,
  operation: () => Promise<T>
): Promise<T> {
  await validateServerContext();
  return trustedPIIAccessContext.run(context, operation);
}

/**
 * SECURITY UTILITY: Enhanced validation for PII access functions
 *
 * Combines server context validation with authentication validation
 * to ensure sensitive data access is properly authorized.
 *
 * @throws Error if validation fails
 */
export async function validatePIIAccess(): Promise<void> {
  // First validate server context
  await validateServerContext();

  if (trustedPIIAccessContext.getStore()) {
    return;
  }

  // Then validate authentication
  try {
    await validatePrivyToken();
  } catch (error) {
    throw new Error('SECURITY VIOLATION: PII access requires valid authentication context');
  }
}
