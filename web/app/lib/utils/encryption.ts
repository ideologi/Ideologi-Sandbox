import crypto from 'crypto';
import { env } from '@/env';

/**
 * Encryption utility for sensitive user data
 * Uses AES-256-GCM for authenticated encryption
 * Generates SHA-256 hashes for searchable indexes
 *
 * HYBRID MODE ENABLED:
 * - encrypt(): Only encrypts plain-text data. If data is already encrypted, returns as-is.
 * - decrypt(): Only decrypts encrypted data. If data is plain-text, returns as-is.
 * - This allows gradual migration: existing plain-text users remain readable,
 *   while new users are automatically encrypted.
 *
 * IMPORTANT: Set DATA_ENCRYPTION_KEY in environment variables
 * This should be a 32-byte (64 hex characters) secret key
 *
 * @example
 * // Encrypting new data
 * const encrypted = encrypt('user@example.com'); // Returns encrypted base64
 *
 * // Reading can handle both
 * const plain = decrypt('user@example.com'); // Returns 'user@example.com' (plain-text)
 * const decrypted = decrypt(encrypted); // Returns 'user@example.com' (decrypted)
 *
 * // Generating search hashes
 * const hash = generateSearchHash('user@example.com'); // SHA-256 hash for exact match
 * const domain = extractEmailDomain('user@example.com'); // 'example.com' for partial search
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16; // For GCM mode
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 32;
const MIN_ENCRYPTED_LENGTH = 88; // Minimum length for encrypted data (base64 encoded salt+iv+tag+data)

/**
 * Check if a string looks like it's already encrypted
 * Encrypted values are base64 and have minimum length due to salt+iv+tag+data
 */
export function isEncrypted(value: string | null | undefined): boolean {
  if (!value || typeof value !== 'string') {
    return false;
  }

  // Check minimum length
  if (value.length < MIN_ENCRYPTED_LENGTH) {
    return false;
  }

  // Check if it's valid base64
  const base64Regex = /^[A-Za-z0-9+/]+=*$/;
  if (!base64Regex.test(value)) {
    return false;
  }

  // Try to decode and check if it has the expected structure
  try {
    const decoded = Buffer.from(value, 'base64');
    // Should have at least: salt (32) + iv (16) + authTag (16) + some encrypted data (>0)
    return decoded.length >= (SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH + 1);
  } catch {
    return false;
  }
}

/**
 * Get encryption key from environment
 * Falls back to a development key (NOT FOR PRODUCTION)
 */
function getEncryptionKey(): Buffer {
  const key = env.DATA_ENCRYPTION_KEY;

  // Convert hex string to buffer (expecting 64 hex chars = 32 bytes)
  return Buffer.from(key, 'hex');
}

/**
 * Generate SHA-256 hash for searchable index
 * Used for exact match searches on encrypted fields
 */
export function generateSearchHash(value: string | null | undefined): string | null {
  if (!value || value.trim() === '') {
    return null;
  }

  // Normalize value (lowercase, trim) for consistent hashing
  const normalized = value.toLowerCase().trim();
  
  return crypto
    .createHash('sha256')
    .update(normalized)
    .digest('hex');
}

/**
 * Extract domain from email address for partial search
 * Example: 'user@example.com' -> 'example.com'
 */
export function extractEmailDomain(email: string | null | undefined): string | null {
  if (!email || typeof email !== 'string') {
    return null;
  }

  const trimmed = email.trim();
  const atIndex = trimmed.lastIndexOf('@');
  
  if (atIndex === -1 || atIndex === trimmed.length - 1) {
    return null;
  }

  return trimmed.substring(atIndex + 1).toLowerCase();
}

/**
 * Encrypt sensitive data
 * Returns base64-encoded string containing: salt + iv + authTag + encryptedData
 *
 * HYBRID MODE: If data is already encrypted, returns it as-is.
 * This allows gradual migration from plain-text to encrypted data.
 */
export function encrypt(plaintext: string | null | undefined): string | null {
  if (!plaintext || plaintext.trim() === '') {
    return null;
  }

  // Check if already encrypted - if so, return as-is
  if (isEncrypted(plaintext)) {
    return plaintext;
  }

  try {
    const key = getEncryptionKey();

    // Generate random IV and salt
    const iv = crypto.randomBytes(IV_LENGTH);
    const salt = crypto.randomBytes(SALT_LENGTH);

    // Derive key with salt for additional security
    const derivedKey = crypto.pbkdf2Sync(key, salt, 100000, 32, 'sha256');

    // Create cipher
    const cipher = crypto.createCipheriv(ALGORITHM, derivedKey, iv);

    // Encrypt
    let encrypted = cipher.update(plaintext, 'utf8', 'base64');
    encrypted += cipher.final('base64');

    // Get auth tag
    const authTag = cipher.getAuthTag();

    // Combine: salt + iv + authTag + encrypted data
    const combined = Buffer.concat([
      salt,
      iv,
      authTag,
      Buffer.from(encrypted, 'base64')
    ]);

    return combined.toString('base64');
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Failed to encrypt data');
  }
}

/**
 * Decrypt sensitive data
 * Expects base64-encoded string containing: salt + iv + authTag + encryptedData
 *
 * HYBRID MODE: If data is NOT encrypted (plain-text), returns it as-is.
 * This allows reading both encrypted and legacy plain-text data.
 */
export function decrypt(ciphertext: string | null | undefined): string | null {
  if (!ciphertext || ciphertext.trim() === '') {
    return null;
  }

  // Check if it's encrypted - if not, return plain-text as-is
  if (!isEncrypted(ciphertext)) {
    return ciphertext;
  }

  try {
    const key = getEncryptionKey();

    // Decode from base64
    const combined = Buffer.from(ciphertext, 'base64');

    // Extract components
    const salt = combined.subarray(0, SALT_LENGTH);
    const iv = combined.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
    const authTag = combined.subarray(
      SALT_LENGTH + IV_LENGTH,
      SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH
    );
    const encrypted = combined.subarray(SALT_LENGTH + IV_LENGTH + AUTH_TAG_LENGTH);

    // Derive key with salt
    const derivedKey = crypto.pbkdf2Sync(key, salt, 100000, 32, 'sha256');

    // Create decipher
    const decipher = crypto.createDecipheriv(ALGORITHM, derivedKey, iv);
    decipher.setAuthTag(authTag);

    // Decrypt
    let decrypted = decipher.update(encrypted.toString('base64'), 'base64', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error);
    // Don't throw - return null for corrupted/invalid data
    // This prevents crashes when data format changes
    return null;
  }
}

/**
 * Encrypt multiple fields in an object
 * Returns new object with encrypted fields
 */
export function encryptFields<T extends Record<string, any>>(
  obj: T,
  fields: (keyof T)[]
): T {
  const result = { ...obj };

  for (const field of fields) {
    if (typeof result[field] === 'string') {
      result[field] = encrypt(result[field] as string) as any;
    }
  }

  return result;
}

/**
 * Decrypt multiple fields in an object
 * Returns new object with decrypted fields
 */
export function decryptFields<T extends Record<string, any>>(
  obj: T,
  fields: (keyof T)[]
): T {
  const result = { ...obj };

  for (const field of fields) {
    if (typeof result[field] === 'string') {
      result[field] = decrypt(result[field] as string) as any;
    }
  }

  return result;
}

/**
 * List of encrypted fields in the users table
 */
export const ENCRYPTED_USER_FIELDS = [
  'email',
  'walletAddress',
  'location',
  'timezone',
] as const;

/**
 * Encrypt user data with hash index generation
 * Encrypts sensitive fields and generates searchable hash indexes
 */
export function encryptUserData<T extends Record<string, any>>(userData: T): T {
  const result = { ...userData };

  // Encrypt email and generate hash indexes
  if ((result as any).email && typeof (result as any).email === 'string') {
    const originalEmail = (userData as any).email;
    (result as any).email = encrypt((result as any).email);
    (result as any).emailSearchHash = generateSearchHash(originalEmail); // Hash original value
    (result as any).emailDomain = extractEmailDomain(originalEmail);
  }

  // Encrypt wallet address and generate hash index
  if ((result as any).walletAddress && typeof (result as any).walletAddress === 'string') {
    const originalWallet = (userData as any).walletAddress;
    (result as any).walletAddress = encrypt((result as any).walletAddress);
    (result as any).walletAddressHash = generateSearchHash(originalWallet); // Hash original value
  }

  // Encrypt location and timezone (no search indexes needed)
  if ((result as any).location && typeof (result as any).location === 'string') {
    (result as any).location = encrypt((result as any).location);
  }

  if ((result as any).timezone && typeof (result as any).timezone === 'string') {
    (result as any).timezone = encrypt((result as any).timezone);
  }

  return result;
}

/**
 * Decrypt user data
 * Decrypts sensitive fields (hash indexes remain as-is)
 */
export function decryptUserData<T extends Record<string, any>>(userData: T): T {
  return decryptFields(userData, ENCRYPTED_USER_FIELDS as any);
}

/**
 * Decrypt array of users
 * Helper function for batch operations
 */
export function decryptUsers<T extends Record<string, any>>(users: T[]): T[] {
  return users.map(user => decryptUserData(user));
}

/**
 * Encrypt transaction hash
 * Simple wrapper for encrypting transaction hashes
 */
export function encryptTransactionHash(txHash: string | null | undefined): string | null {
  return encrypt(txHash);
}

/**
 * Decrypt transaction hash
 * Simple wrapper for decrypting transaction hashes
 */
export function decryptTransactionHash(txHash: string | null | undefined): string | null {
  return decrypt(txHash);
}

/**
 * Encrypt transaction data
 * Encrypts the txHash field in transaction objects
 */
export function encryptTransactionData<T extends Record<string, any>>(transactionData: T): T {
  const result = { ...transactionData };

  if ((result as any).txHash && typeof (result as any).txHash === 'string') {
    (result as any).txHash = encrypt((result as any).txHash);
  }

  return result;
}

/**
 * Decrypt transaction data
 * Decrypts the txHash field in transaction objects
 */
export function decryptTransactionData<T extends Record<string, any>>(transactionData: T): T {
  const result = { ...transactionData };

  if ((result as any).txHash && typeof (result as any).txHash === 'string') {
    (result as any).txHash = decrypt((result as any).txHash);
  }

  return result;
}

/**
 * Decrypt array of transactions
 * Helper function for batch operations
 */
export function decryptTransactions<T extends Record<string, any>>(transactions: T[]): T[] {
  return transactions.map(transaction => decryptTransactionData(transaction));
}