import { z } from "zod";
import { platformSettings } from "@/db/schema";

export const platformSettingSchema = z.object({
  // Admin fields
  signer: z.string().optional(),
  resultPostRelayer: z.string().optional(),
  treasury: z.string().optional(),
  agencyFeePercentageThreshold: z.number().min(0).max(10000).optional(),
  maxTransactionFeePercentage: z.number().min(0).max(10000).optional(),
  
  // Maintainer fields
  initiatorPeripheryPlatformFee: z.string().optional(),
  freeParticipantsForUnfundedHyperlogues: z.number().min(0).optional(),
  perParticipantFeeForUnfundedHyperlogues: z.string().optional(),
  defaultPostResultsGraceOffset: z.number().min(0).optional(),
  maxPostResultsGraceOffset: z.number().min(0).optional(),
  minimumMaxParticipants: z.number().min(1).optional(),
  maxRewardClaimOffset: z.number().min(0).optional(),
  
  // App-specific fields
  autoModerateContent: z.boolean().optional(),
  profanityFilterLevel: z.enum(["low", "medium", "high"]).optional(),
  requireEmailVerification: z.boolean().optional(),
  requireApproval: z.boolean().optional(),
  emailNotificationsEnabled: z.boolean().optional(),
  reminderHours: z.number().min(1).max(72).optional(),
  autoPublishHyperlogueAfterDeadline: z.boolean().optional(),
  
  // Token Exchange settings
  tokenExchangeEnabledForAll: z.boolean().optional(),
  tokenExchangeEnabledForWhitelisted: z.boolean().optional(),
  
  // Required for validation
  walletAddress: z.string(),
});

export type PlatformSettings = z.infer<typeof platformSettingSchema>;
export type dbPlatformSettings = typeof platformSettings.$inferSelect;
