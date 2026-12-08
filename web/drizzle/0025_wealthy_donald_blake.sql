ALTER TABLE "user_social_links" DROP CONSTRAINT "user_social_links_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "user_social_links" ADD CONSTRAINT "user_social_links_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE no action ON UPDATE no action;