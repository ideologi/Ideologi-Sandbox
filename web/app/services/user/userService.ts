import { db } from "@/db";
import { users } from "@/db/schema";
import { generateFromEmail, generateUsername } from "unique-username-generator";

/**
 * Generates a unique username for a new user
 * Uses multiple strategies with increasing complexity to ensure uniqueness
 * @param email User's email address (optional)
 * @returns A unique username string
 */
export async function generateUniqueUsername(email: string | null): Promise<string> {
  // Try generating from email first if available
  let attempts = 0;
  const maxAttempts = 5;
  
  // Different strategies for username generation
  const generateUsernameStrategies = [
    // Strategy 1: From email with no random digits
    () => email ? generateFromEmail(email, 0) : generateUsername('-', 0, 15),
    // Strategy 2: From email with 2 random digits
    () => email ? generateFromEmail(email, 2) : generateUsername('-', 2, 15),
    // Strategy 3: From email with 3 random digits
    () => email ? generateFromEmail(email, 3) : generateUsername('-', 3, 15),
    // Strategy 4: Random username with 3 random digits
    () => generateUsername('-', 3, 15),
    // Strategy 5: Completely random with timestamp for uniqueness
    () => `user-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`
  ];
  
  while (attempts < maxAttempts) {
    // Select strategy based on attempt number
    const strategy = generateUsernameStrategies[Math.min(attempts, generateUsernameStrategies.length - 1)];
    const candidateUsername = strategy();
    
    // Check if username exists
    const existingUser = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.username, candidateUsername)
    });
    
    if (!existingUser) {
      return candidateUsername;
    }
    
    attempts++;
  }
  
  // Fallback to timestamp-based username which should always be unique
  return `user-${Date.now().toString(36)}${Math.random().toString(36).substring(2, 7)}`;
}
