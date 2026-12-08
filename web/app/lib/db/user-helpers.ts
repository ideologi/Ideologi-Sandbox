/**
 * Database Helper Functions for User Operations with Encryption
 *
 * This module provides type-safe wrappers for user CRUD operations that automatically
 * handle encryption/decryption of sensitive fields and use hash indexes for searching.
 *
 * IMPORTANT: Use these functions instead of direct database access to ensure
 * all sensitive user data is properly encrypted/decrypted.
 *
 * SEARCHABLE FIELDS:
 * - Email: Uses emailSearchHash for exact match, emailDomain for partial search
 * - Wallet Address: Uses walletAddressHash for exact match
 * - Location/Timezone: Encrypted, not searchable
 */

import { db } from '@/db';
import { users } from '@/db/schema';
import { eq, or, ilike } from 'drizzle-orm';
import {
  encryptUserData,
  decryptUserData,
  decryptUsers,
  generateSearchHash,
  extractEmailDomain,
} from '@/app/lib/utils/encryption';

/**
 * Type for user data returned from database (encrypted)
 */
type EncryptedUser = typeof users.$inferSelect;

/**
 * Type for user data with decrypted fields (for application use)
 */
export type DecryptedUser = Omit<
  EncryptedUser,
  'email' | 'walletAddress' | 'location' | 'timezone'
> & {
  email: string | null;
  walletAddress: string | null;
  location: string | null;
  timezone: string | null;
};

/**
 * Type for creating a new user (before encryption)
 */
export type NewUserInput = typeof users.$inferInsert;

/**
 * Get a user by privyId with decrypted fields
 */
export async function getUserByPrivyId(
  privyId: string
): Promise<DecryptedUser | null> {
  try {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.privyId, privyId))
      .limit(1);

    if (result.length === 0) {
      return null;
    }

    return decryptUserData(result[0]) as DecryptedUser;
  } catch (error) {
    console.error('Error fetching user by privyId:', error);
    throw error;
  }
}

/**
 * Get a user by email using hash index for exact match
 * Much faster than encrypting search term - uses SHA-256 hash lookup
 */
export async function getUserByEmail(
  email: string
): Promise<DecryptedUser | null> {
  try {
    // Generate hash of the search email
    const emailHash = generateSearchHash(email);

    if (!emailHash) {
      return null;
    }

    // Search using the hash index (exact match only)
    const result = await db
      .select()
      .from(users)
      .where(eq(users.emailSearchHash, emailHash))
      .limit(1);

    if (result.length === 0) {
      return null;
    }

    return decryptUserData(result[0]) as DecryptedUser;
  } catch (error) {
    console.error('Error fetching user by email:', error);
    throw error;
  }
}

/**
 * Get a user by wallet address using hash index for exact match
 * Much faster than encrypting search term - uses SHA-256 hash lookup
 */
export async function getUserByWalletAddress(
  walletAddress: string
): Promise<DecryptedUser | null> {
  try {
    // Generate hash of the search wallet address
    const walletHash = generateSearchHash(walletAddress);

    if (!walletHash) {
      return null;
    }

    // Search using the hash index (exact match only)
    const result = await db
      .select()
      .from(users)
      .where(eq(users.walletAddressHash, walletHash))
      .limit(1);

    if (result.length === 0) {
      return null;
    }

    return decryptUserData(result[0]) as DecryptedUser;
  } catch (error) {
    console.error('Error fetching user by wallet address:', error);
    throw error;
  }
}

/**
 * Search users by email domain (partial search)
 * Example: searching 'gmail.com' finds all users with @gmail.com emails
 */
export async function getUsersByEmailDomain(
  domain: string
): Promise<DecryptedUser[]> {
  try {
    const normalizedDomain = domain.toLowerCase().trim();

    const result = await db
      .select()
      .from(users)
      .where(eq(users.emailDomain, normalizedDomain));

    return decryptUsers(result) as DecryptedUser[];
  } catch (error) {
    console.error('Error fetching users by email domain:', error);
    throw error;
  }
}

/**
 * Search users by email with partial match support
 * For partial searches, extracts domain and searches emailDomain field
 * For exact searches, uses hash index
 */
export async function searchUsersByEmail(
  emailQuery: string
): Promise<DecryptedUser[]> {
  try {
    const trimmedQuery = emailQuery.trim().toLowerCase();

    // If query contains @, it might be a full email or domain search
    if (trimmedQuery.includes('@')) {
      // Try exact match first using hash
      const exactMatch = await getUserByEmail(trimmedQuery);
      if (exactMatch) {
        return [exactMatch];
      }

      // Extract domain for partial search
      const domain = extractEmailDomain(trimmedQuery);
      if (domain) {
        return getUsersByEmailDomain(domain);
      }
    } else {
      // No @ sign - treat as domain search
      return getUsersByEmailDomain(trimmedQuery);
    }

    return [];
  } catch (error) {
    console.error('Error searching users by email:', error);
    throw error;
  }
}

/**
 * Get a user by username with decrypted fields
 */
export async function getUserByUsername(
  username: string
): Promise<DecryptedUser | null> {
  try {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (result.length === 0) {
      return null;
    }

    return decryptUserData(result[0]) as DecryptedUser;
  } catch (error) {
    console.error('Error fetching user by username:', error);
    throw error;
  }
}

/**
 * Create a new user with automatic encryption of sensitive fields
 * Automatically generates hash indexes for searchable fields
 */
export async function createUser(userData: NewUserInput): Promise<DecryptedUser> {
  try {
    // Encrypt sensitive fields and generate hash indexes
    const encryptedData = encryptUserData(userData);

    const result = await db.insert(users).values(encryptedData).returning();

    if (result.length === 0) {
      throw new Error('Failed to create user');
    }

    return decryptUserData(result[0]) as DecryptedUser;
  } catch (error) {
    console.error('Error creating user:', error);
    throw error;
  }
}

/**
 * Create the user if their privyId is not yet present, otherwise refresh their
 * contact fields. Atomic at the database level via ON CONFLICT, so concurrent
 * or repeated bootstrap requests for the same Privy account never raise a
 * duplicate-key error. On conflict only the contact fields are touched;
 * username, role, and other established profile data are preserved.
 */
export async function upsertUserByPrivyId(
  userData: NewUserInput
): Promise<{ user: DecryptedUser }> {
  try {
    const encryptedData = encryptUserData(userData);

    const conflictColumns = [
      "email",
      "walletAddress",
      "emailSearchHash",
      "emailDomain",
      "walletAddressHash",
    ] as const;

    const conflictSet: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    for (const column of conflictColumns) {
      const value = (encryptedData as Record<string, unknown>)[column];
      if (value !== undefined && value !== null) {
        conflictSet[column] = value;
      }
    }

    const result = await db
      .insert(users)
      .values(encryptedData)
      .onConflictDoUpdate({ target: users.privyId, set: conflictSet })
      .returning();

    if (result.length === 0) {
      throw new Error("Failed to upsert user");
    }

    return { user: decryptUserData(result[0]) as DecryptedUser };
  } catch (error) {
    console.error("Error upserting user:", error);
    throw error;
  }
}

/**
 * Update a user with automatic encryption of sensitive fields
 * Automatically updates hash indexes when email or walletAddress changes
 */
export async function updateUser(
  privyId: string,
  updates: Partial<NewUserInput>
): Promise<DecryptedUser | null> {
  try {
    // Encrypt sensitive fields in updates and regenerate hash indexes
    const encryptedUpdates = encryptUserData(updates);

    const result = await db
      .update(users)
      .set(encryptedUpdates)
      .where(eq(users.privyId, privyId))
      .returning();

    if (result.length === 0) {
      return null;
    }

    return decryptUserData(result[0]) as DecryptedUser;
  } catch (error) {
    console.error('Error updating user:', error);
    throw error;
  }
}

/**
 * Get all users with decrypted fields
 * WARNING: Use with caution on
 large datasets. Consider pagination.
 */
export async function getAllUsers(): Promise<DecryptedUser[]> {
  try {
    const result = await db.select().from(users);
    return decryptUsers(result) as DecryptedUser[];
  } catch (error) {
    console.error('Error fetching all users:', error);
    throw error;
  }
}

/**
 * Delete a user by privyId
 */
export async function deleteUser(privyId: string): Promise<boolean> {
  try {
    const result = await db
      .delete(users)
      .where(eq(users.privyId, privyId))
      .returning();

    return result.length > 0;
  } catch (error) {
    console.error('Error deleting user:', error);
    throw error;
  }
}