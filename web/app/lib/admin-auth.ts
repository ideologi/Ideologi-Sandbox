import { NextRequest } from "next/server";
import { validatePrivyToken } from "@/app/lib/server/utils";
import { getUserPermissions } from "./server/contract-roles";
import { getUserByPrivyId } from "@/app/lib/db/user-helpers";
import { isDbRole, type DbRole } from "./admin-roles";
import { assertAccountUsable } from "@/app/lib/auth/account-status";

/**
 * Validate admin request and check permissions (for POST requests with body)
 */
export async function validateAdminRequest(request: NextRequest) {
  let payload;
  try {
    payload = await validatePrivyToken();
    if (!payload?.sub) {
      throw new Error("No valid user session");
    }
  } catch (error) {
    console.error("Admin auth validation failed:", error instanceof Error ? error.message : "Unknown error");
    if (error instanceof Error) {
      if (error.message.includes("expired")) {
        throw new Error("Authentication token has expired. Please refresh and try again.");
      }
      if (error.message.includes("invalid")) {
        throw new Error("Authentication token is invalid. Please log in again.");
      }
    }
    throw new Error("Authentication failed. Please refresh the page and try again.");
  }

  const body = await request.json();
  const walletAddress = body.walletAddress;

  if (!walletAddress) {
    throw new Error("Wallet address is required");
  }

  const user = await getUserByPrivyId(payload.sub!);

  if (!user || user.walletAddress?.toLowerCase() !== walletAddress.toLowerCase()) {
    throw new Error("Wallet address mismatch - unauthorized");
  }

  assertAccountUsable(user);

  // Check DB role
  if (!isDbRole(user.role)) {
    throw new Error("Unauthorized - no admin permissions");
  }

  const dbRole = user.role as DbRole;

  // Only fetch on-chain permissions when actually needed (e.g. contract operations)
  const permissions = await getUserPermissions(walletAddress);

  return {
    userId: payload.sub,
    walletAddress,
    dbRole,
    permissions,
    body
  };
}

/**
 * Validate admin access for GET requests (no body parsing).
 * Uses DB role as the primary access check.
 */
export async function validateAdminAccess() {
  let payload;
  try {
    payload = await validatePrivyToken();
    if (!payload?.sub) {
      throw new Error("No valid user session");
    }
  } catch (error) {
    console.error("Admin auth validation failed:", error instanceof Error ? error.message : "Unknown error");
    if (error instanceof Error) {
      if (error.message.includes("expired")) {
        throw new Error("Authentication token has expired. Please refresh and try again.");
      }
      if (error.message.includes("invalid")) {
        throw new Error("Authentication token is invalid. Please log in again.");
      }
    }
    throw new Error("Authentication failed. Please refresh the page and try again.");
  }

  const user = await getUserByPrivyId(payload.sub!);

  if (!user || !user.walletAddress) {
    throw new Error("User not found or no wallet address");
  }

  assertAccountUsable(user);

  // Check DB role
  if (!isDbRole(user.role)) {
    throw new Error("Unauthorized - no admin permissions");
  }

  const dbRole = user.role as DbRole;

  // Still fetch on-chain permissions for contract operation checks
  const permissions = await getUserPermissions(user.walletAddress);

  return {
    userId: payload.sub,
    walletAddress: user.walletAddress,
    dbRole,
    permissions
  };
}

/**
 * Check if user has specific permission
 */
export function requirePermission(permissions: Record<string, boolean>, permissionKey: string) {
  if (!permissions[permissionKey]) {
    throw new Error(`Insufficient permissions: ${permissionKey} required`);
  }
}
