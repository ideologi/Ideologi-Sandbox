ALTER TABLE "reports" DROP CONSTRAINT "reports_reporter_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "reports" DROP CONSTRAINT "reports_reported_user_id_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "reports" DROP CONSTRAINT "reports_resolved_by_users_privy_id_fk";
--> statement-breakpoint
ALTER TABLE "reports" ALTER COLUMN "reporter_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ALTER COLUMN "reported_user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_users_privy_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."users"("privy_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reported_user_id_users_privy_id_fk" FOREIGN KEY ("reported_user_id") REFERENCES "public"."users"("privy_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_resolved_by_users_privy_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("privy_id") ON DELETE set null ON UPDATE no action;