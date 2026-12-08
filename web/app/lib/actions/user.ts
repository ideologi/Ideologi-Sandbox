"use server";

import { eq, desc, or, ilike, asc, and as drizzleAnd } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { users } from "@/db/schema";
import { z } from "zod";
import { validatePrivyToken, validateAdminAccess } from "@/app/lib/server/utils";
import { requireRole } from "@/app/lib/auth/session";
import { DB_ROLES, type DbRole } from "@/app/lib/admin-roles";
import { userUpdateSchemaWithId } from "@/app/lib/types/user";
import { sendProfileUpdateEmail } from "@/app/services/email/emailService";
import { updateUserSocialLinks } from "@/app/lib/query/socialLinks";
import { getUserByPrivyId, updateUser as updateUserHelper, getUserByEmail, getUserByWalletAddress } from "@/app/lib/db/user-helpers";
import { decryptUsers } from "@/app/lib/utils/encryption";

export async function updateUserProfileAction(formData: FormData) {
  try {
    // Convert FormData to an object for Zod
    const rawData = Object.fromEntries(formData.entries());

    // Parse with your extended schema
    const parsed = userUpdateSchemaWithId.parse(rawData);
    const {
      userId,
      linkedin,
      instagram,
      bluesky,
      telegram,
      discord,
      farcaster,
      // The rest of the fields we actually want to update
      ...rest
    } = parsed;

    // Decide who is updating
    const payload = await validatePrivyToken();
    if (!payload?.sub) {
      return { success: false, error: "No valid user session." };
    }

    // Check if user is admin using contract-based roles
    const { isAuthorized: isAdmin } = await validateAdminAccess();

    // If admin + userId was provided, we update that user; otherwise, update payload.sub
    const targetUser = isAdmin && userId ? userId : payload.sub;

    // Get the user data before update (decrypted automatically)
    const userData = await getUserByPrivyId(targetUser);

    if (!userData) {
      return { success: false, error: "User not found." };
    }

    // Build social links from individual fields
    const socialLinksData: Record<string, string> = {};
    if (linkedin?.trim()) socialLinksData.linkedin = linkedin.trim();
    if (instagram?.trim()) socialLinksData.instagram = instagram.trim();
    if (bluesky?.trim()) socialLinksData.bluesky = bluesky.trim();
    if (telegram?.trim()) socialLinksData.telegram = telegram.trim();
    if (discord?.trim()) socialLinksData.discord = discord.trim();
    if (farcaster?.trim()) socialLinksData.farcaster = farcaster.trim();

    // Update social links in the new normalized table
    const socialLinksResult = await updateUserSocialLinks(targetUser, socialLinksData);
    if (!socialLinksResult.success) {
      return { success: false, error: `Failed to update social links: ${socialLinksResult.error}` };
    }

    // Merge everything into a single `updateData` (excluding social links fields)
    // `rest` includes fields like firstName, lastName, role, status, etc.
    const updateData = { ...rest };

    // Social links are handled separately via the normalized table

    // If you're *not* admin, remove role/status from updateData
    if (!isAdmin) {
      delete updateData.role;
      delete updateData.status;
    }

    // Check email uniqueness if email is being updated
    if ('email' in updateData && updateData.email && updateData.email !== userData.email) {
      const existingUser = await getUserByEmail(updateData.email as string);
      
      // If email exists and belongs to a different user, reject the update
      if (existingUser && existingUser.privyId !== targetUser) {
        return { success: false, error: "Email address is already in use by another user" };
      }
    }

    // Check wallet address uniqueness if wallet address is being updated
    if ('walletAddress' in updateData && updateData.walletAddress && updateData.walletAddress !== userData.walletAddress) {
      const existingUser = await getUserByWalletAddress(updateData.walletAddress as string);
      
      // If wallet address exists and belongs to a different user, reject the update
      if (existingUser && existingUser.privyId !== targetUser) {
        return { success: false, error: "Wallet address is already in use by another user" };
      }
    }

    // Only update the users table if there are non-social-link fields to update
    if (Object.keys(updateData).length > 0) {
      // Use encryption-aware update helper
      await updateUserHelper(targetUser, updateData);
    }

    // Check if username or fullname (displayName) was changed
    const usernameChanged = updateData.username && updateData.username !== userData.username;
    const displayNameChanged = updateData.displayName && updateData.displayName !== userData.displayName;

    // Send profile update email if username or displayName changed
    if (usernameChanged || displayNameChanged) {
      const updatedField = usernameChanged && displayNameChanged
        ? "username and display name"
        : usernameChanged
          ? "username"
          : "display name";
      await sendProfileUpdateEmail(targetUser, updatedField);
    }

    revalidatePath("/profile");
    return { success: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: error.issues.map((i) => i.message).join(", "),
      };
    }
    console.error(error);
    return { success: false, error: (error as Error).message };
  }
}

export async function fetchUsers(searchParams?: {
  search?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: string;
  pageSize?: string;
}) {
  try {
    await requireRole("admin");

    // Pagination parameters
    const page = parseInt(searchParams?.page || '1', 10);
    const pageSize = parseInt(searchParams?.pageSize || '20', 10);
    const offset = (page - 1) * pageSize;

    // Start with a base query
    const baseQuery = db.select().from(users);

    // Build where conditions for search
    // NOTE: Can only search unencrypted fields (email, firstName, lastName are encrypted)
    const whereConditions = [];
    if (searchParams?.search) {
      whereConditions.push(
        or(
          ilike(users.username, `%${searchParams.search}%`),
          ilike(users.displayName, `%${searchParams.search}%`),
          ilike(users.privyId, `%${searchParams.search}%`)
        )
      );
    }

    // Apply sorting
    // NOTE: Cannot sort by encrypted fields (email, firstName, lastName) - sorting would be on encrypted values
    const sortField = searchParams?.sortBy || 'createdAt';
    const sortOrder = searchParams?.sortOrder === 'asc' ? asc : desc;

    let orderBy;
    switch (sortField) {
      case 'username':
        orderBy = sortOrder(users.username);
        break;
      case 'displayName':
        orderBy = sortOrder(users.displayName);
        break;
      case 'role':
        orderBy = sortOrder(users.role);
        break;
      case 'createdAt':
        orderBy = sortOrder(users.createdAt);
        break;
      default:
        orderBy = sortOrder(users.createdAt);
    }

    // Get total count for pagination
    const countQuery = db.select({ count: users.privyId }).from(users)
      .where(whereConditions.length > 0 ? drizzleAnd(...whereConditions) : undefined);
    
    const totalCountResult = await countQuery;
    const totalCount = totalCountResult.length;
    const totalPages = Math.ceil(totalCount / pageSize);

    // Execute query with all conditions + pagination
    const usersList = await baseQuery
      .where(whereConditions.length > 0 ? drizzleAnd(...whereConditions) : undefined)
      .orderBy(orderBy)
      .limit(pageSize)
      .offset(offset);

    // Decrypt user data before returning
    const decryptedUsers = decryptUsers(usersList);

    return {
      success: true,
      data: decryptedUsers,
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      }
    };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
}

export async function updateUser(userId: string, data: any) {
  try {
    await requireRole("admin");

    // Check email uniqueness if email is being updated
    if ('email' in data && data.email) {
      const existingUser = await getUserByEmail(data.email as string);
      
      // If email exists and belongs to a different user, reject the update
      if (existingUser && existingUser.privyId !== userId) {
        throw new Error("Email address is already in use by another user");
      }
    }

    // Check wallet address uniqueness if wallet address is being updated
    if ('walletAddress' in data && data.walletAddress) {
      const existingUser = await getUserByWalletAddress(data.walletAddress as string);
      
      // If wallet address exists and belongs to a different user, reject the update
      if (existingUser && existingUser.privyId !== userId) {
        throw new Error("Wallet address is already in use by another user");
      }
    }

    // Update the user with encryption
    await updateUserHelper(userId, {
      ...data,
      updatedAt: new Date().toISOString(),
    });

    revalidatePath("/admin/users");
    return { success: true };
  } catch (error) {
    console.error("Error updating user:", error);
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Update a user's DB role. Only admins can do this.
 * Valid roles: "user", "admin", "maintainer", "moderator"
 */
export async function updateUserDbRole(
  targetPrivyId: string,
  newRole: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { isAuthorized, dbRole } = await validateAdminAccess();
    if (!isAuthorized || dbRole !== "admin") {
      return { success: false, error: "Only admins can assign roles" };
    }

    const validRoles = ["user", ...DB_ROLES];
    if (!validRoles.includes(newRole)) {
      return { success: false, error: `Invalid role: ${newRole}` };
    }

    await db
      .update(users)
      .set({ role: newRole, updatedAt: new Date().toISOString() })
      .where(eq(users.privyId, targetPrivyId));

    revalidatePath("/admin/users");
    return { success: true };
  } catch (error) {
    console.error("Error updating user role:", error);
    return { success: false, error: (error as Error).message };
  }
}
