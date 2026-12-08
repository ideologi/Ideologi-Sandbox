CREATE TABLE IF NOT EXISTS "user_social_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar NOT NULL,
	"platform" varchar(50) NOT NULL,
	"url" varchar(500) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_social_links_user_id_platform_unique" UNIQUE("user_id","platform")
);
--> statement-breakpoint
ALTER TABLE IF EXISTS "user_social_links" ADD CONSTRAINT "user_social_links_user_id_users_privy_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("privy_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_user_social_links_user_id" ON "user_social_links" USING btree ("user_id");
