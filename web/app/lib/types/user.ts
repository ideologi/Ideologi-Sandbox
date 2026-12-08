import { users } from "@/db/schema";
import { z } from "zod";
import { createUpdateSchema } from "drizzle-zod";

export type User = typeof users.$inferSelect;

// Type for social links record (key-value pairs)
export type SocialLinksRecord = Record<string, string>;

// Schema for user profile form validation
export const UserProfileSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  username: z.string().optional(),
  bio: z.string().max(1200, "Bio cannot exceed 1200 characters").optional(),
  linkedin: z.string().url().optional().or(z.literal("")),
  instagram: z.string().url().optional().or(z.literal("")),
  bluesky: z.string().url().optional().or(z.literal("")),
  telegram: z.string().url().optional().or(z.literal("")),
  discord: z.string().url().optional().or(z.literal("")),
  farcaster: z.string().url().optional().or(z.literal("")),
  website: z.string().url().optional().or(z.literal("")),
  location: z.string().optional(),
  timezone: z.string().optional(),
  profilePictureUrl: z.string().optional(),
});

// Form error state type
export type UserProfileState = {
  errors?: {
    firstName?: string[];
    lastName?: string[];
    username?: string[];
    bio?: string[];
    linkedin?: string[];
    instagram?: string[];
    bluesky?: string[];
    telegram?: string[];
    discord?: string[];
    farcaster?: string[];
    website?: string[];
    location?: string[];
    timezone?: string[];
  };
  message?: string | null;
};

// Create base update schema from users table
const baseUpdateSchema = createUpdateSchema(users);

// Schema for user profile updates (excluding socialLinks since it's been removed)
export const userUpdateSchema = baseUpdateSchema.pick({
  firstName: true,
  lastName: true,
  displayName: true,
  username: true,
  bio: true,
  location: true,
  timezone: true,
  profilePictureUrl: true,

  // Admin-only fields
  role: true,
  status: true,
  isActive: true,
  isBanned: true,
});

// Extended schema with ID and social fields
export const userUpdateSchemaWithId = userUpdateSchema.extend({
  userId: z.string().optional(),
  linkedin: z.string().optional(),
  instagram: z.string().optional(),
  bluesky: z.string().optional(),
  telegram: z.string().optional(),
  discord: z.string().optional(),
  farcaster: z.string().optional(),
  website: z.string().optional(),
});

// DBUser type that includes social links from the normalized table
export type DBUser = User & {
  socialLinks: SocialLinksRecord | null;
};
