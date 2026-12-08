ALTER TABLE "platform_settings" ADD COLUMN "min_participants_funded" integer DEFAULT 12;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "min_participants_unfunded" integer DEFAULT 12;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "min_participants_token_exchange" integer DEFAULT 12;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD CONSTRAINT "min_participants_funded_check" CHECK ("platform_settings"."min_participants_funded" >= 7);--> statement-breakpoint
ALTER TABLE "platform_settings" ADD CONSTRAINT "min_participants_unfunded_check" CHECK ("platform_settings"."min_participants_unfunded" >= 7);--> statement-breakpoint
ALTER TABLE "platform_settings" ADD CONSTRAINT "min_participants_token_exchange_check" CHECK ("platform_settings"."min_participants_token_exchange" >= 7);