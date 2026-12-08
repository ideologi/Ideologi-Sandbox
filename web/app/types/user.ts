import { z } from "zod";
import { users, userSocialLinks } from "@/db/schema";

// Legacy social links schema (for backward compatibility during migration)
export const legacySocialLinksSchema = z.object({
  twitter: z.string().url().nullish(),
  linkedin: z.string().url().nullish(),
  facebook: z.string().url().nullish(),
  instagram: z.string().url().nullish(),
  telegram: z.string().url().nullish(),
  discord: z.string().url().nullish(),
  farcaster: z.string().url().nullish(),
  bluesky: z.string().url().nullish(),
});

// New social links schema for the normalized table
export const socialLinkSchema = z.object({
  id: z.string(),
  platform: z.enum(['twitter', 'linkedin', 'facebook', 'instagram', 'telegram', 'discord', 'farcaster', 'bluesky']),
  url: z.string().url(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type LegacySocialLinks = z.infer<typeof legacySocialLinksSchema>;
export type SocialLink = z.infer<typeof socialLinkSchema>;
export type SocialLinks = SocialLink[]; // New format is an array of social links

// Extend the DB types - during migration we support both formats
export type DBUser = Omit<typeof users.$inferSelect, "socialLinks"> & {
  socialLinks: LegacySocialLinks | null; // Legacy JSON field
  normalizedSocialLinks?: SocialLinks; // New normalized social links
};

// New user type with normalized social links
export type UserWithSocialLinks = Omit<typeof users.$inferSelect, "socialLinks"> & {
  socialLinks: SocialLinks;
};

// Profile update schema - supports both legacy and new format during migration
export const profileUpdateSchema = z.object({
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  username: z.string().min(3).nullish(),
  bio: z.string().max(500).nullish(),
  location: z.string().nullish(),
  timezone: z.string().nullish(),
  profilePictureUrl: z.string().url().nullish(),
  // Legacy format for backward compatibility
  socialLinks: legacySocialLinksSchema.nullish(),
  // Individual social link fields for form processing
  twitter: z.string().nullish(),
  linkedin: z.string().nullish(),
  facebook: z.string().nullish(),
  instagram: z.string().nullish(),
  telegram: z.string().nullish(),
  discord: z.string().nullish(),
  farcaster: z.string().nullish(),
  bluesky: z.string().nullish(),
});

// Admin-only fields
export const adminUpdateSchema = profileUpdateSchema.extend({
  role: z.enum(["user", "admin", "superadmin"]).nullish(),
  status: z.enum(["active", "inactive", "banned", "pending"]).nullish(),
});

export type ProfileFormData = z.infer<typeof profileUpdateSchema>;
export type AdminFormData = z.infer<typeof adminUpdateSchema>;
