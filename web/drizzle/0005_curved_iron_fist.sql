DROP TABLE "sent_notifications" CASCADE;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "href" varchar;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "status" varchar DEFAULT 'pending';