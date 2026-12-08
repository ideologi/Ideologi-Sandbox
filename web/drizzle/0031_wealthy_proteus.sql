CREATE INDEX IF NOT EXISTS "idx_users_email_search_hash" ON "users" USING btree ("email_search_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_users_email_domain" ON "users" USING btree ("email_domain");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_users_wallet_address_hash" ON "users" USING btree ("wallet_address_hash");--> statement-breakpoint
ALTER TABLE "hyperlogues" DROP COLUMN "redistribution_status";--> statement-breakpoint
ALTER TABLE "platform_settings" DROP COLUMN "buffer_time_hours";--> statement-breakpoint
ALTER TABLE "platform_settings" DROP COLUMN "transaction_fee_percentage";--> statement-breakpoint
ALTER TABLE "platform_settings" DROP COLUMN "max_agency_fee_percentage";--> statement-breakpoint
ALTER TABLE "platform_settings" DROP COLUMN "max_token_redemption_days";--> statement-breakpoint
ALTER TABLE "platform_settings" DROP COLUMN "commission_fee_token_exchange";--> statement-breakpoint
ALTER TABLE "platform_settings" DROP COLUMN "max_agency_fee_percentage_token_exchange";--> statement-breakpoint
ALTER TABLE "platform_settings" DROP COLUMN "initiator_gas_fee";--> statement-breakpoint
ALTER TABLE "platform_settings" DROP COLUMN "entrant_gas_fee";
