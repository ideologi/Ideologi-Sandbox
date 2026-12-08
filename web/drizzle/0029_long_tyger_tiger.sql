ALTER TABLE "platform_settings" ADD COLUMN IF NOT EXISTS "singleton" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD CONSTRAINT "unique_platform_settings_singleton" UNIQUE("singleton");
