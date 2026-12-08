import { hasRoleAccess, isDbRole, type DbRole } from "@/app/lib/admin-roles";

export type Action = "read" | "create" | "update" | "delete" | "moderate" | "manage";

export type SubjectType =
  | "Hyperlogue"
  | "Submission"
  | "Notification"
  | "User"
  | "AdminSettings"
  | "Moderation"
  | "SupportTicket";

export type Subject = SubjectType | { type: SubjectType; ownerId?: string | null };

export interface PolicyUser {
  id: string;
  role: DbRole | null;
}

function isStaff(user: PolicyUser, min: DbRole): boolean {
  return isDbRole(user.role) && hasRoleAccess(user.role, min);
}

function isOwner(user: PolicyUser, ownerId?: string | null): boolean {
  return !!ownerId && ownerId === user.id;
}

export function can(user: PolicyUser, action: Action, subject: Subject): boolean {
  const type = typeof subject === "string" ? subject : subject.type;
  const ownerId = typeof subject === "string" ? undefined : subject.ownerId;

  if (user.role === "admin") {
    return true;
  }

  switch (type) {
    case "Hyperlogue":
      if (action === "read" || action === "create") return true;
      if (action === "moderate") return isStaff(user, "moderator");
      if (action === "update" || action === "delete") {
        return isOwner(user, ownerId) || isStaff(user, "maintainer");
      }
      return false;

    case "Submission":
      if (action === "read" || action === "create") return true;
      if (action === "moderate") return isStaff(user, "moderator");
      if (action === "update" || action === "delete") {
        return isOwner(user, ownerId) || isStaff(user, "maintainer");
      }
      return false;

    case "Notification":
      return isOwner(user, ownerId);

    case "User":
      if (action === "read" || action === "update") return isOwner(user, ownerId);
      return false;

    case "AdminSettings":
      return isStaff(user, "maintainer");

    case "Moderation":
      return isStaff(user, "moderator");

    case "SupportTicket":
      if (action === "create") return true;
      if (action === "manage" || action === "moderate") return isStaff(user, "moderator");
      if (action === "read" || action === "update") {
        return isOwner(user, ownerId) || isStaff(user, "moderator");
      }
      return false;

    default:
      return false;
  }
}
