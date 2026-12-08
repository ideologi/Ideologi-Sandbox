import "server-only";

import { validatePrivyToken } from "@/app/lib/server/utils";
import { getUserByPrivyId, type DecryptedUser } from "@/app/lib/db/user-helpers";
import { hasRoleAccess, isDbRole, type DbRole } from "@/app/lib/admin-roles";
import { UnauthorizedError, ForbiddenError } from "./errors";
import { assertAccountUsable } from "./account-status";
import type { PolicyUser } from "./policy";

export interface SessionUser extends PolicyUser {
  id: string;
  role: DbRole | null;
  walletAddress: string | null;
  status: string | null;
}

function toSessionUser(user: DecryptedUser): SessionUser {
  return {
    id: user.privyId,
    role: isDbRole(user.role) ? user.role : null,
    walletAddress: user.walletAddress,
    status: user.status,
  };
}

export async function requireUser(): Promise<SessionUser> {
  let sub: string | undefined;
  try {
    const payload = await validatePrivyToken();
    sub = payload.sub;
  } catch {
    throw new UnauthorizedError();
  }

  if (!sub) {
    throw new UnauthorizedError();
  }

  const user = await getUserByPrivyId(sub);
  if (!user) {
    throw new UnauthorizedError("No account for this session");
  }

  assertAccountUsable(user);
  return toSessionUser(user);
}

// Requires a signed-in caller with at least this role.
export async function requireRole(min: DbRole): Promise<SessionUser> {
  const user = await requireUser();
  if (!isDbRole(user.role) || !hasRoleAccess(user.role, min)) {
    throw new ForbiddenError();
  }
  return user;
}

// Null for guests and for banned or inactive accounts.
export async function getOptionalUser(): Promise<SessionUser | null> {
  try {
    return await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof ForbiddenError) {
      return null;
    }
    throw error;
  }
}
