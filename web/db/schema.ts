import { relations } from "drizzle-orm";
import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  integer,
  uuid,
  varchar,
  boolean,
  decimal,
  json,
  unique,
  index,
  uniqueIndex,
  foreignKey,
  check,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  privyId: varchar("privy_id").primaryKey().notNull(),
  username: varchar("username").unique(),
  email: varchar("email").unique(),
  // password field removed - using Privy authentication
  walletAddress: varchar("wallet_address"),

  // Hash indexes for searchable encrypted fields
  emailSearchHash: varchar("email_search_hash", { length: 64 }), // SHA-256 hash for exact email match
  emailDomain: varchar("email_domain", { length: 255 }), // Plain-text domain for partial email search
  walletAddressHash: varchar("wallet_address_hash", { length: 64 }), // SHA-256 hash for exact wallet match

  role: varchar("role").default("user"), // user, admin, superadmin
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  displayName: varchar("display_name"),
  bio: text("bio"),
  location: varchar("location"),
  timezone: varchar("timezone"),
  profilePictureUrl: varchar("profile_picture_url"),
  // socialLinks field removed - migrated to user_social_links table
  status: varchar("status").default("active"), // active, inactive, banned, pending

  // Whitelist features
  tokenExchangeWhitelisted: boolean("token_exchange_whitelisted").default(false),

  // Not used by the sandbox, which sends no signup ETH deposit. Kept so the
  // schema matches the migrations.
  signupGrantWei: decimal("signup_grant_wei", { precision: 78, scale: 0 }),

  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  isActive: boolean("is_active").default(true),
  isBanned: boolean("is_banned").default(false),
  isEmailVerified: boolean("is_email_verified").default(false),
}, (table) => ({
  // Indexes for searchable hash fields
  emailSearchHashIdx: index("idx_users_email_search_hash").on(table.emailSearchHash),
  emailDomainIdx: index("idx_users_email_domain").on(table.emailDomain),
  walletAddressHashIdx: index("idx_users_wallet_address_hash").on(table.walletAddressHash),
}));

// New normalized social links table
export const userSocialLinks = pgTable("user_social_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: varchar("user_id").notNull().references(() => users.privyId),
  platform: varchar("platform", { length: 50 }).notNull(),
  url: varchar("url", { length: 500 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  userPlatformUnique: unique().on(table.userId, table.platform),
  userIdIdx: index("idx_user_social_links_user_id").on(table.userId),
}));

export const hyperlogues = pgTable("hyperlogues", {
  // Identity and User fields
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),

  // Basic Information
  title: varchar("title").notNull(),
  slug: varchar("slug"),
  description: text("description"),

  // Configuration
  isPublic: boolean("is_public"),
  isPaid: boolean("is_paid"),
  license: varchar("license"),
  // approvalStatus: varchar("approval_status").default("pending"), // pending, approved, rejected

  // Hyperlogue Type and Financial Model
  hyperlogueType: varchar("hyperlogue_type").default("crowdfund"), // 'free', 'crowdfund', 'token_exchange'
  agencyFeePercentage: decimal("agency_fee_percentage", { precision: 5, scale: 2 }).default("0.00"),

  // Financial Information (Updated for blockchain compatibility)
  amount: text("amount"), // Store as string "1000000000000000000" (1 ETH in wei)
  payoutAmount: text("payout_amount"), // Store exact wei/token base unit amount
  entranceFee: text("entrance_fee"), // Store exact wei/token base unit amount
  initiatorContribution: text("initiator_contribution"),
  participationContributionMinimum: text("participation_contribution_minimum"),

  // Token Information (for crowdfund and general use)
  payoutToken: varchar("payout_token"), // Token contract address
  payoutTokenDecimals: integer("payout_token_decimals"), // Store decimals for formatting
  payoutTokenSymbol: varchar("payout_token_symbol"), // e.g., "ETH", "DEO"

  // Token Exchange specific fields
  participationToken: varchar("participation_token"), // Token contract address for participants
  participationTokenDecimals: integer("participation_token_decimals"),
  participationTokenSymbol: varchar("participation_token_symbol"),
  participationContributionAmount: text("participation_contribution_amount"), // Fixed amount for token exchange
  initiatorToken: varchar("initiator_token"), // Different token for initiator
  initiatorTokenDecimals: integer("initiator_token_decimals"),
  initiatorTokenSymbol: varchar("initiator_token_symbol"),

  // Optional: For display purposes
  displayAmount: text("display_amount"), // Optional human readable amount "1.0"

  // Merkle Tree Data
  merkleRoot: text("merkle_root"),
  isPayoutRootPosted: boolean("is_payout_root_posted").default(false),

  // Participation Settings
  minParticipants: integer("min_participants"),
  maxParticipants: integer("max_participants"),
  matchesToEvaluate: integer("matches_to_evaluate"),
  evaluationsPerParticipant: integer("evaluations_per_participant"),

  // Timestamps (All UTC)
  submissionDeadline: timestamp("submission_deadline", {
    mode: "string",
    withTimezone: true,
  }),
  evaluationStartDate: timestamp("evaluation_start_date", {
    mode: "string",
    withTimezone: true,
  }),
  evaluationCompletionDate: timestamp("evaluation_completion_date", {
    mode: "string",
    withTimezone: true,
  }),
  insightPublishingDate: timestamp("insight_publishing_date", {
    mode: "string",
    withTimezone: true,
  }),
  tokenRedemptionDate: timestamp("token_redemption_date", {
    mode: "string",
    withTimezone: true,
  }),
  evaluationPhaseLength: integer("evaluation_phase_length"),

  // Status Fields
  status: varchar("status"),
  redistributionComplete: boolean("redistribution_complete").default(false),
  lastNotifiedStatus: varchar("last_notified_status"),
  pairingComplete: boolean("pairing_complete").default(false),
  participantCount: integer("participant_count").default(0),
  claimStatus: varchar("claim_status", { length: 20 }).default("NOT_STARTED"),
  lastClaimIndex: integer("last_claim_index").default(0),

  agencyFeeDispersed: boolean("agency_fee_dispersed").default(false),

  // ISSUE_CONFIRMED or ISSUE_DENIED; null until a moderator rules on a report
  moderationStatus: varchar("moderation_status"),

  // System Timestamps (UTC)
  createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "string" }).notNull().defaultNow(),
}, (table) => ({
  idxHyperloguesUserId: index("idx_hyperlogues_user_id").on(table.userId),
  idxHyperloguesStatus: index("idx_hyperlogues_status").on(table.status),
}));

export const submissions = pgTable("submissions", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  hyperlogueId: uuid("hyperlogue_id") // Ensure this is of type uuid
    .notNull()
    .references(() => hyperlogues.id),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  title: varchar("title"),
  description: text("description"),
  mindshare: integer("mindshare").default(0),
  effectiveMindshare: integer("effective_mindshare").default(0),
  rewardAmount: text("reward_amount"),
  claimStatus: varchar("claim_status", { length: 20 }).default("NOT_CLAIMED"),
  merkleProof: text("merkle_proof"),
  // ISSUE_CONFIRMED or ISSUE_DENIED; null until a moderator rules on a report
  moderationStatus: varchar("moderation_status"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxSubmissionsHyperlogueId: index("idx_submissions_hyperlogue_id").on(table.hyperlogueId),
  idxSubmissionsUserId: index("idx_submissions_user_id").on(table.userId),
  idxSubmissionsMindshare: index("idx_submissions_mindshare").on(table.mindshare),
  // Add unique constraint for composite foreign key reference
  uniqueSubmissionsIdHyperlogueId: unique("unique_submissions_id_hyperlogue_id").on(table.id, table.hyperlogueId),
}));

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  title: varchar("title"), // Add title field for meaningful notification titles
  message: text("message").notNull(),
  read: boolean("read").default(false),
  href: varchar("href"),
  status: varchar("status").default("pending"), // pending, sent, failed
  type: varchar("type").default("alert"), // alert, fyi
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  // Unique constraint to prevent duplicate notifications
  uniqueNotification: unique("unique_notification").on(table.userId, table.message, table.href, table.type),
  idxNotificationsUserId: index("idx_notifications_user_id").on(table.userId),
}));

export const evaluationPairs = pgTable("evaluation_pairs", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  hyperlogueId: uuid("hyperlogue_id")
    .notNull()
    .references(() => hyperlogues.id),
  submissionId1: uuid("submission_id_1")
    .notNull()
    .references(() => submissions.id),
  submissionId2: uuid("submission_id_2")
    .notNull()
    .references(() => submissions.id),
  evaluatorId: varchar("evaluator_id").references(() => users.privyId, {
    onDelete: "set null",
  }),
  isEvaluated: boolean("is_evaluated").default(false),
  iterationNumber: integer("iteration_number"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxEvaluationPairsHyperlogueId: index("idx_evaluation_pairs_hyperlogue_id").on(table.hyperlogueId),
  idxEvaluationPairsSubmissionId1: index("idx_evaluation_pairs_submission_id_1").on(table.submissionId1),
  idxEvaluationPairsSubmissionId2: index("idx_evaluation_pairs_submission_id_2").on(table.submissionId2),
  idxEvaluationPairsEvaluatorId: index("idx_evaluation_pairs_evaluator_id").on(table.evaluatorId),
}));

export const evaluations = pgTable("evaluations", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  evaluationPairId: uuid("evaluation_pair_id")
    .notNull()
    .references(() => evaluationPairs.id),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  submission1Mindshare: integer("submission1_mindshare").notNull(),
  submission2Mindshare: integer("submission2_mindshare").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxEvaluationsEvaluationPairId: index("idx_evaluations_evaluation_pair_id").on(table.evaluationPairId),
  idxEvaluationsUserId: index("idx_evaluations_user_id").on(table.userId),
}));

export const reports = pgTable("reports", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  reporterId: varchar("reporter_id")
    .references(() => users.privyId, { onDelete: "set null" }),
  entityType: varchar("entity_type").notNull(), // hyperlogue, user, submission
  entityId: varchar("entity_id").notNull(),
  reportedUserId: varchar("reported_user_id")
    .references(() => users.privyId, { onDelete: "set null" }),
  reason: text("reason").notNull(),
  status: varchar("status").default("pending"), // pending, resolved, dismissed
  resolution: text("resolution"),
  resolvedBy: varchar("resolved_by").references(() => users.privyId, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxReportsReporterId: index("idx_reports_reporter_id").on(table.reporterId),
  idxReportsReportedUserId: index("idx_reports_reported_user_id").on(table.reportedUserId),
  idxReportsResolvedBy: index("idx_reports_resolved_by").on(table.resolvedBy),
}));

export const userRelationships = pgTable("user_relationships", {
  id: uuid("id").defaultRandom().primaryKey(),
  followerId: varchar("follower_id")
    .notNull()
    .references(() => users.privyId),
  followingId: varchar("following_id")
    .notNull()
    .references(() => users.privyId),
  status: varchar("status").notNull().default("following"), // "following" or "connected"
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  uniqueFollowerFollowing: unique("unique_follower_following").on(table.followerId, table.followingId),
  idxUserRelationshipsFollowerId: index("idx_user_relationships_follower_id").on(table.followerId),
  idxUserRelationshipsFollowingId: index("idx_user_relationships_following_id").on(table.followingId),
}));

export const transactions = pgTable("transactions", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  hyperlogueId: uuid("hyperlogue_id").references(() => hyperlogues.id, {
    onDelete: "set null",
  }),
  type: varchar("type").notNull(), // submission_fee, payout, refund, agency_commission, initiator_contribution, participant_contribution, participant_earnings
  amount: text("amount").notNull(),
  platformFee: text("platform_fee"),
  contributionFee: text("contribution_fee"),
  status: varchar("status").notNull(), // pending, completed, failed
  txHash: varchar("tx_hash"),
  metadata: json("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxTransactionsUserId: index("idx_transactions_user_id").on(table.userId),
  idxTransactionsHyperlogueId: index("idx_transactions_hyperlogue_id").on(table.hyperlogueId),
  idxTransactionsUserIdStatusCreatedAt: index("idx_transactions_user_id_status_created_at").on(
    table.userId,
    table.status,
    table.createdAt,
  ),
}));

export const supportedTokens = pgTable("supported_tokens", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  name: varchar("name").notNull(),
  symbol: varchar("symbol").notNull(),
  decimals: integer("decimals").notNull(),
  address: varchar("address").notNull().unique(),
  creationAllowed: boolean("creation_allowed").default(false),
  logo: varchar("logo"),
  active: boolean("active").default(false),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
});

export const contentModeration = pgTable("content_moderation", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  entityType: varchar("entity_type").notNull(), // hyperlogue, submission, user_profile
  entityId: varchar("entity_id").notNull(),
  action: varchar("action").notNull(), // mask, delete, warn
  reason: text("reason"),
  moderatorId: varchar("moderator_id")
    .references(() => users.privyId, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxContentModerationModeratorId: index("idx_content_moderation_moderator_id").on(table.moderatorId),
}));

export const hyperlogueBookmarks = pgTable("hyperlogue_bookmarks", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  hyperlogueId: uuid("hyperlogue_id")
    .notNull()
    .references(() => hyperlogues.id),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxHyperlogueBookmarksUserId: index("idx_hyperlogue_bookmarks_user_id").on(table.userId),
  idxHyperlogueBookmarksHyperlogueId: index("idx_hyperlogue_bookmarks_hyperlogue_id").on(table.hyperlogueId),
}));

export const insightBookmarks = pgTable("insight_bookmarks", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  submissionId: uuid("submission_id")
    .notNull()
    .references(() => submissions.id),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxInsightBookmarksUserId: index("idx_insight_bookmarks_user_id").on(table.userId),
  idxInsightBookmarksSubmissionId: index("idx_insight_bookmarks_submission_id").on(table.submissionId),
}));

export const hyperlogueFlags = pgTable("hyperlogue_flags", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  hyperlogueId: uuid("hyperlogue_id")
    .notNull()
    .references(() => hyperlogues.id),
  reason: text("reason"),
  flaggedInsightId: uuid("flagged_insight_id")
    .references(() => submissions.id),
  status: varchar("status").default("PENDING"), // PENDING, RETRACTED, ISSUE_CONFIRMED, ISSUE_DENIED
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxHyperlogueFlagsUserId: index("idx_hyperlogue_flags_user_id").on(table.userId),
  idxHyperlogueFlagsHyperlogueId: index("idx_hyperlogue_flags_hyperlogue_id").on(table.hyperlogueId),
  idxHyperlogueFlagsFlaggedInsightId: index("idx_hyperlogue_flags_flagged_insight_id").on(table.flaggedInsightId),
  // two indexes since NULL insight ids don't collide, retracted rows can repeat
  uniqHyperlogueFlagsUserHyperlogue: uniqueIndex("uniq_hyperlogue_flags_user_hyperlogue")
    .on(table.userId, table.hyperlogueId)
    .where(sql`${table.flaggedInsightId} IS NULL AND ${table.status} <> 'RETRACTED'`),
  uniqHyperlogueFlagsUserInsight: uniqueIndex("uniq_hyperlogue_flags_user_insight")
    .on(table.userId, table.flaggedInsightId)
    .where(sql`${table.flaggedInsightId} IS NOT NULL AND ${table.status} <> 'RETRACTED'`),
  // Composite foreign key to ensure the flagged submission belongs to the same hyperlogue
  fkFlagsSubmissionHyperlogue: foreignKey({
    columns: [table.flaggedInsightId, table.hyperlogueId],
    foreignColumns: [submissions.id, submissions.hyperlogueId],
    name: "fk_flags_submission_hyperlogue",
  }),
}));

export const feedbacks = pgTable("feedbacks", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  submissionId1: uuid("submission_id_1")
    .notNull()
    .references(() => submissions.id),
  submissionId2: uuid("submission_id_2")
    .notNull()
    .references(() => submissions.id),
  message: text("message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  idxFeedbacksUserId: index("idx_feedbacks_user_id").on(table.userId),
  idxFeedbacksSubmissionId1: index("idx_feedbacks_submission_id_1").on(table.submissionId1),
  idxFeedbacksSubmissionId2: index("idx_feedbacks_submission_id_2").on(table.submissionId2),
}));

export const supportTickets = pgTable("support_tickets", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  title: varchar("title").notNull(),
  content: text("content").notNull(),
  status: varchar("status", { length: 20 })
    .default("open")
    .notNull(), // open, in_progress, resolved, closed
  priority: varchar("priority", { length: 20 })
    .default("medium")
    .notNull(), // low, medium, high, urgent
  category: varchar("category", { length: 50 }).notNull(), // general, technical, billing, etc.
  assignedTo: varchar("assigned_to").references(() => users.privyId),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true, mode: "string" }),
}, (table) => ({
  idxSupportTicketsUserId: index("idx_support_tickets_user_id").on(table.userId),
  idxSupportTicketsAssignedTo: index("idx_support_tickets_assigned_to").on(table.assignedTo),
}));

export const supportTicketComments = pgTable("support_ticket_comments", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => supportTickets.id),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.privyId),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxSupportTicketCommentsTicketId: index("idx_support_ticket_comments_ticket_id").on(table.ticketId),
  idxSupportTicketCommentsUserId: index("idx_support_ticket_comments_user_id").on(table.userId),
}));

export const platformSettings = pgTable("platform_settings", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),

  // Singleton constraint - ensures only one record can exist
  singleton: boolean("singleton").notNull().default(true),

  // Token Exchange Settings
  tokenExchangeEnabledForAll: boolean("token_exchange_enabled_for_all").default(false),
  tokenExchangeEnabledForWhitelisted: boolean("token_exchange_enabled_for_whitelisted").default(true),

  // Content Moderation Settings
  autoModerateContent: boolean("auto_moderate_content").default(false),
  profanityFilterLevel: varchar("profanity_filter_level").default("medium"), // low, medium, high

  // Registration Settings
  requireEmailVerification: boolean("require_email_verification").default(true),
  requireApproval: boolean("require_approval").default(false),

  // Notification Settings
  emailNotificationsEnabled: boolean("email_notifications_enabled").default(
    true
  ),
  reminderHours: integer("reminder_hours").default(24),
  autoPublishHyperlogueAfterDeadline: boolean("auto_publish_hyperlogue_after_deadline").default(false),

  // Minimum Participants per Hyperlogue Type (absolute floor: >= 7)
  minParticipantsFunded: integer("min_participants_funded").default(12),
  minParticipantsUnfunded: integer("min_participants_unfunded").default(12),
  minParticipantsTokenExchange: integer("min_participants_token_exchange").default(12),

  // Not used by the sandbox, which sends no signup ETH deposit. Kept so the
  // schema matches the migrations.
  signupGrantEnabled: integer("signup_grant_enabled").notNull().default(0),

  // Audit Fields
  updatedBy: varchar("updated_by").references(() => users.privyId),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .defaultNow()
    .notNull(),
}, (table) => ({
  idxPlatformSettingsUpdatedBy: index("idx_platform_settings_updated_by").on(table.updatedBy),
  // Unique constraint on singleton field to ensure only one record
  uniquePlatformSettingsSingleton: unique("unique_platform_settings_singleton").on(table.singleton),
  // Check constraints: minimum participants floors
  checkMinParticipantsFunded: check("min_participants_funded_check", sql`${table.minParticipantsFunded} >= 7`),
  checkMinParticipantsUnfunded: check("min_participants_unfunded_check", sql`${table.minParticipantsUnfunded} >= 7`),
  checkMinParticipantsTokenExchange: check("min_participants_token_exchange_check", sql`${table.minParticipantsTokenExchange} >= 7`),
  checkSignupGrantEnabled: check("signup_grant_enabled_check", sql`${table.signupGrantEnabled} IN (0, 1)`),
}));

// Create relationships
export const usersRelations = relations(users, ({ many, one }) => ({
  hyperlogues: many(hyperlogues),
  submissions: many(submissions),
  followers: many(userRelationships, { relationName: "followers" }),
  following: many(userRelationships, { relationName: "following" }),
  transactions: many(transactions),
  moderatedContent: many(contentModeration),
  socialLinks: many(userSocialLinks),
  platformSettings: one(platformSettings, {
    fields: [users.privyId],
    references: [platformSettings.updatedBy],
  }),
}));

export const userSocialLinksRelations = relations(userSocialLinks, ({ one }) => ({
  user: one(users, {
    fields: [userSocialLinks.userId],
    references: [users.privyId],
  }),
}));

export const hyperloguesRelations = relations(hyperlogues, ({ one, many }) => ({
  user: one(users, {
    fields: [hyperlogues.userId],
    references: [users.privyId],
  }),
  submissions: many(submissions),
  evalautor: many(evaluationPairs),
}));

export const submissionsRelations = relations(submissions, ({ one }) => ({
  user: one(users, {
    fields: [submissions.userId],
    references: [users.privyId],
  }),
  hyperlogue: one(hyperlogues, {
    fields: [submissions.hyperlogueId],
    references: [hyperlogues.id],
  }),
}));

export const evaluationPairsRelations = relations(
  evaluationPairs,
  ({ one, many }) => ({
    hyperlogue: one(hyperlogues, {
      fields: [evaluationPairs.hyperlogueId],
      references: [hyperlogues.id],
    }),
    submission1: one(submissions, {
      fields: [evaluationPairs.submissionId1],
      references: [submissions.id],
    }),
    submission2: one(submissions, {
      fields: [evaluationPairs.submissionId2],
      references: [submissions.id],
    }),
    evaluator: one(users, {
      fields: [evaluationPairs.evaluatorId],
      references: [users.privyId],
    }),
    evaluations: many(evaluations),
  })
);

export const evaluationsRelations = relations(
  evaluations,
  ({ one }) => ({
    evaluationPair: one(evaluationPairs, {
      fields: [evaluations.evaluationPairId],
      references: [evaluationPairs.id],
    }),
    user: one(users, {
      fields: [evaluations.userId],
      references: [users.privyId],
    }),
  })
);

export const platformSettingsRelations = relations(
  platformSettings,
  ({ one }) => ({
    updatedByUser: one(users, {
      fields: [platformSettings.updatedBy],
      references: [users.privyId],
    }),
  })
);

export const userRelationshipsRelations = relations(
  userRelationships,
  ({ one }) => ({
    follower: one(users, {
      fields: [userRelationships.followerId],
      references: [users.privyId],
    }),
    following: one(users, {
      fields: [userRelationships.followingId],
      references: [users.privyId],
    }),
  })
);

export const reportsRelations = relations(reports, ({ one }) => ({
  reporter: one(users, {
    fields: [reports.reporterId],
    references: [users.privyId],
  }),
  reportedUser: one(users, {
    fields: [reports.reportedUserId],
    references: [users.privyId],
  }),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  user: one(users, {
    fields: [transactions.userId],
    references: [users.privyId],
  }),
  hyperlogue: one(hyperlogues, {
    fields: [transactions.hyperlogueId],
    references: [hyperlogues.id],
  }),
}));

export const contentModerationRelations = relations(
  contentModeration,
  ({ one }) => ({
    moderator: one(users, {
      fields: [contentModeration.moderatorId],
      references: [users.privyId],
    }),
  })
);

export const hyperlogueBookmarksRelations = relations(
  hyperlogueBookmarks,
  ({ one }) => ({
    user: one(users, {
      fields: [hyperlogueBookmarks.userId],
      references: [users.privyId],
    }),
    hyperlogue: one(hyperlogues, {
      fields: [hyperlogueBookmarks.hyperlogueId],
      references: [hyperlogues.id],
    }),
  })
);

export const insightBookmarksRelations = relations(
  insightBookmarks,
  ({ one }) => ({
    user: one(users, {
      fields: [insightBookmarks.userId],
      references: [users.privyId],
    }),
    submission: one(submissions, {
      fields: [insightBookmarks.submissionId],
      references: [submissions.id],
    }),
  })
);

export const hyperlogueFlagsRelations = relations(
  hyperlogueFlags,
  ({ one }) => ({
    user: one(users, {
      fields: [hyperlogueFlags.userId],
      references: [users.privyId],
    }),
    hyperlogue: one(hyperlogues, {
      fields: [hyperlogueFlags.hyperlogueId],
      references: [hyperlogues.id],
    }),
  })
);

export const feedbacksRelations = relations(feedbacks, ({ one }) => ({
  user: one(users, {
    fields: [feedbacks.userId],
    references: [users.privyId],
  }),
  submission1: one(submissions, {
    fields: [feedbacks.submissionId1],
    references: [submissions.id],
  }),
  submission2: one(submissions, {
    fields: [feedbacks.submissionId2],
    references: [submissions.id],
  }),
}));

export const supportTicketsRelations = relations(supportTickets, ({ one, many }) => ({
  user: one(users, {
    fields: [supportTickets.userId],
    references: [users.privyId],
  }),
  comments: many(supportTicketComments),
}));

export const supportTicketCommentsRelations = relations(
  supportTicketComments,
  ({ one }) => ({
    ticket: one(supportTickets, {
      fields: [supportTicketComments.ticketId],
      references: [supportTickets.id],
    }),
    user: one(users, {
      fields: [supportTicketComments.userId],
      references: [users.privyId],
    }),
  })
);

// types
export type HyperlogueType = typeof hyperlogues.$inferSelect & {
  user: {
    walletAddress: string | null;
    privyId: string;
    profilePictureUrl: string | null;
    firstName: string | null;
    lastName: string | null;
    displayName: string | null;
  };
};

// Updated helper functions for type-safe settings management
export type PlatformSettingKey = keyof typeof platformSettings.$inferSelect;

// Types for the relationships
export type UserRelationship = typeof userRelationships.$inferSelect;
export type NewUserRelationship = typeof userRelationships.$inferInsert;
export type SubmissionType = typeof submissions.$inferSelect;
export type SupportedToken = typeof supportedTokens.$inferSelect;
export type NewSupportedToken = typeof supportedTokens.$inferInsert;
