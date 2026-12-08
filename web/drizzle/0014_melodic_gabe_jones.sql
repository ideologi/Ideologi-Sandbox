ALTER TABLE "hyperlogues" ADD COLUMN "hyperlogue_type" varchar DEFAULT 'crowdfund';--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "agency_fee_percentage" numeric(5, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "participation_token" varchar;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "participation_token_decimals" integer;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "participation_token_symbol" varchar;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "participation_contribution_amount" text;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "initiator_token" varchar;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "initiator_token_decimals" integer;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "initiator_token_symbol" varchar;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "max_participants" integer;--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "token_redemption_date" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "token_exchange_enabled_for_all" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "token_exchange_enabled_for_whitelisted" boolean DEFAULT true;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "max_token_redemption_days" integer DEFAULT 30;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "commission_fee_token_exchange" numeric(5, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "max_agency_fee_percentage_token_exchange" numeric(5, 2) DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "token_exchange_whitelisted" boolean DEFAULT false;