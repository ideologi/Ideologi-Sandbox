CREATE TABLE "content_moderation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_type" varchar NOT NULL,
	"entity_id" varchar NOT NULL,
	"action" varchar NOT NULL,
	"reason" text,
	"moderator_id" varchar NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evaluation_pairs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hyperlogue_id" uuid NOT NULL,
	"submission_id_1" uuid NOT NULL,
	"submission_id_2" uuid NOT NULL,
	"evaluator_id" varchar,
	"is_evaluated" boolean DEFAULT false,
	"evaluated_by" json DEFAULT '[]'::json,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evaluation_pair_id" uuid NOT NULL,
	"user_id" varchar NOT NULL,
	"submission1_mindshare" integer NOT NULL,
	"submission2_mindshare" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedbacks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"submission_id_1" uuid NOT NULL,
	"submission_id_2" uuid NOT NULL,
	"message" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hyperlogue_bookmarks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"hyperlogue_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hyperlogue_flags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"hyperlogue_id" uuid NOT NULL,
	"reason" text,
	"status" varchar DEFAULT 'pending',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hyperlogues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"title" varchar NOT NULL,
	"slug" varchar,
	"description" text,
	"is_public" boolean,
	"is_paid" boolean,
	"license" varchar,
	"amount" text,
	"payout_amount" text,
	"entrance_fee" text,
	"initiator_contribution" text,
	"participation_contribution_minimum" text,
	"payout_token" varchar,
	"payout_token_decimals" integer,
	"payout_token_symbol" varchar,
	"display_amount" text,
	"merkle_root" text,
	"is_payout_root_posted" boolean DEFAULT false,
	"min_participants" integer,
	"matches_to_evaluate" integer,
	"evaluations_per_participant" integer,
	"submission_deadline" timestamp with time zone,
	"evaluation_start_date" timestamp with time zone,
	"evaluation_completion_date" timestamp with time zone,
	"insight_publishing_date" timestamp with time zone,
	"evaluation_phase_length" integer,
	"status" varchar,
	"redistribution_complete" boolean DEFAULT false,
	"last_notified_status" varchar,
	"pairing_complete" boolean DEFAULT false,
	"participant_count" integer DEFAULT 0,
	"claim_status" varchar(20) DEFAULT 'NOT_STARTED',
	"last_claim_index" integer DEFAULT 0,
	"redistribution_status" boolean DEFAULT false,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"message" text NOT NULL,
	"read" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"buffer_time_hours" integer DEFAULT 48 NOT NULL,
	"transaction_fee_percentage" numeric(5, 2) DEFAULT '5.00' NOT NULL,
	"max_agency_fee_percentage" numeric(5, 2) DEFAULT '10.00' NOT NULL,
	"auto_moderate_content" boolean DEFAULT false,
	"profanity_filter_level" varchar DEFAULT 'medium',
	"require_email_verification" boolean DEFAULT true,
	"require_approval" boolean DEFAULT false,
	"email_notifications_enabled" boolean DEFAULT true,
	"reminder_hours" integer DEFAULT 24,
	"updated_by" varchar,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" varchar NOT NULL,
	"entity_type" varchar NOT NULL,
	"entity_id" varchar NOT NULL,
	"reported_user_id" varchar NOT NULL,
	"reason" text NOT NULL,
	"status" varchar DEFAULT 'pending',
	"resolution" text,
	"resolved_by" varchar,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sent_notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"hyperlogue_id" uuid NOT NULL,
	"type" varchar NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hyperlogue_id" uuid NOT NULL,
	"user_id" varchar NOT NULL,
	"title" varchar,
	"description" text,
	"rank" integer,
	"mindshare" integer DEFAULT 0,
	"effective_mindshare" integer DEFAULT 0,
	"reward_amount" text,
	"claim_status" varchar(20) DEFAULT 'NOT_CLAIMED',
	"merkle_proof" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_ticket_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticket_id" uuid NOT NULL,
	"user_id" varchar NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"title" varchar NOT NULL,
	"content" text NOT NULL,
	"status" varchar(20) DEFAULT 'open' NOT NULL,
	"priority" varchar(20) DEFAULT 'medium' NOT NULL,
	"category" varchar(50) NOT NULL,
	"assigned_to" varchar,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"hyperlogue_id" uuid,
	"type" varchar NOT NULL,
	"amount" text NOT NULL,
	"status" varchar NOT NULL,
	"tx_hash" varchar,
	"metadata" json,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"follower_id" varchar NOT NULL,
	"following_id" varchar NOT NULL,
	"status" varchar DEFAULT 'following' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"privy_id" varchar PRIMARY KEY NOT NULL,
	"username" varchar,
	"email" varchar,
	"password" varchar,
	"wallet_address" varchar,
	"role" varchar DEFAULT 'user',
	"first_name" varchar,
	"last_name" varchar,
	"display_name" varchar,
	"bio" text,
	"location" varchar,
	"timezone" varchar,
	"profile_picture_url" varchar,
	"social_links" json,
	"status" varchar DEFAULT 'active',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"is_active" boolean DEFAULT true,
	"is_banned" boolean DEFAULT false,
	"is_email_verified" boolean DEFAULT false,
	"last_login_at" timestamp with time zone,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "content_moderation" ADD CONSTRAINT "content_moderation_moderator_id_users_privy_id_fk" FOREIGN KEY ("moderator_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluation_pairs" ADD CONSTRAINT "evaluation_pairs_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluation_pairs" ADD CONSTRAINT "evaluation_pairs_submission_id_1_submissions_id_fk" FOREIGN KEY ("submission_id_1") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluation_pairs" ADD CONSTRAINT "evaluation_pairs_submission_id_2_submissions_id_fk" FOREIGN KEY ("submission_id_2") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluation_pairs" ADD CONSTRAINT "evaluation_pairs_evaluator_id_users_privy_id_fk" FOREIGN KEY ("evaluator_id") REFERENCES "public"."users"("privy_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_evaluation_pair_id_evaluation_pairs_id_fk" FOREIGN KEY ("evaluation_pair_id") REFERENCES "public"."evaluation_pairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_submission_id_1_submissions_id_fk" FOREIGN KEY ("submission_id_1") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_submission_id_2_submissions_id_fk" FOREIGN KEY ("submission_id_2") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogue_bookmarks" ADD CONSTRAINT "hyperlogue_bookmarks_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogue_bookmarks" ADD CONSTRAINT "hyperlogue_bookmarks_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogue_flags" ADD CONSTRAINT "hyperlogue_flags_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogue_flags" ADD CONSTRAINT "hyperlogue_flags_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD CONSTRAINT "hyperlogues_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD CONSTRAINT "platform_settings_updated_by_users_privy_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_users_privy_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reported_user_id_users_privy_id_fk" FOREIGN KEY ("reported_user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_resolved_by_users_privy_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sent_notifications" ADD CONSTRAINT "sent_notifications_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sent_notifications" ADD CONSTRAINT "sent_notifications_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_ticket_comments" ADD CONSTRAINT "support_ticket_comments_ticket_id_support_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."support_tickets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_ticket_comments" ADD CONSTRAINT "support_ticket_comments_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assigned_to_users_privy_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_hyperlogue_id_hyperlogues_id_fk" FOREIGN KEY ("hyperlogue_id") REFERENCES "public"."hyperlogues"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_relationships" ADD CONSTRAINT "user_relationships_follower_id_users_privy_id_fk" FOREIGN KEY ("follower_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_relationships" ADD CONSTRAINT "user_relationships_following_id_users_privy_id_fk" FOREIGN KEY ("following_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;