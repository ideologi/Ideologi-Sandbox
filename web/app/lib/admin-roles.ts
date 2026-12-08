/**
 * DB-based admin roles and page access configuration.
 *
 * To change which roles can access which pages, update PAGE_ACCESS below.
 * Role hierarchy means higher roles automatically inherit lower role access.
 */

export const DB_ROLES = ["admin", "maintainer", "moderator"] as const;
export type DbRole = (typeof DB_ROLES)[number];

/** Role hierarchy — higher number = more access */
export const ROLE_HIERARCHY: Record<DbRole, number> = {
  admin: 3,
  maintainer: 2,
  moderator: 1,
};

/**
 * Minimum DB role required to access each admin page.
 * Maintainer inherits moderator access; admin inherits all.
 */
export const PAGE_ACCESS: Record<string, DbRole> = {
  "/admin": "moderator",
  "/admin/hyperlogues": "moderator",
  "/admin/moderation": "moderator",
  "/admin/submissions": "moderator",
  "/admin/tokens": "maintainer",
  "/admin/transactions": "maintainer",
  "/admin/settings": "maintainer",
  "/admin/users": "admin",
};

export function isDbRole(role: string | null | undefined): role is DbRole {
  return DB_ROLES.includes(role as DbRole);
}

export function hasRoleAccess(userRole: DbRole, requiredRole: DbRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}

export function canAccessPage(userRole: DbRole, path: string): boolean {
  const requiredRole = PAGE_ACCESS[path];
  if (!requiredRole) return false;
  return hasRoleAccess(userRole, requiredRole);
}

export function getAccessiblePages(userRole: DbRole): string[] {
  return Object.entries(PAGE_ACCESS)
    .filter(([, requiredRole]) => hasRoleAccess(userRole, requiredRole))
    .map(([path]) => path);
}
