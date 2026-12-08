CREATE TABLE "supported_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar NOT NULL,
	"symbol" varchar NOT NULL,
	"decimals" integer NOT NULL,
	"address" varchar NOT NULL,
	"creation_allowed" boolean DEFAULT false,
	"active" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supported_tokens_address_unique" UNIQUE("address")
);
