ALTER TABLE "content_moderation" DROP CONSTRAINT "content_moderation_moderator_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "content_moderation" ALTER COLUMN "moderator_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "content_moderation" ADD CONSTRAINT "content_moderation_moderator_id_users_privy_id_fk" FOREIGN KEY ("moderator_id") REFERENCES "public"."users"("privy_id") ON DELETE set null ON UPDATE no action;