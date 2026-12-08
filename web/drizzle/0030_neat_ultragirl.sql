ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_search_hash" varchar(64);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_domain" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "wallet_address_hash" varchar(64);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_users_email_search_hash" ON "users" USING btree ("email_search_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_users_email_domain" ON "users" USING btree ("email_domain");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_users_wallet_address_hash" ON "users" USING btree ("wallet_address_hash");
