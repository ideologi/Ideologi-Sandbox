ALTER TABLE "hyperlogue_flags" ALTER COLUMN "status" SET DEFAULT 'PENDING';--> statement-breakpoint
ALTER TABLE "hyperlogues" ADD COLUMN "moderation_status" varchar;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "moderation_status" varchar;--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "hyperlogue_flags"
    WHERE "status" IS NOT NULL AND "status" NOT IN ('pending', 'flagged', 'rejected')
  ) THEN
    RAISE EXCEPTION 'hyperlogue_flags contains status values other than pending, flagged and rejected; resolve them before running this migration';
  END IF;
END $$;--> statement-breakpoint
UPDATE "hyperlogue_flags" SET "status" = 'PENDING' WHERE "status" IS NULL OR "status" = 'pending';--> statement-breakpoint
UPDATE "hyperlogue_flags" SET "status" = 'ISSUE_CONFIRMED' WHERE "status" = 'flagged';--> statement-breakpoint
UPDATE "hyperlogue_flags" SET "status" = 'ISSUE_DENIED' WHERE "status" = 'rejected';--> statement-breakpoint
UPDATE "hyperlogues" h SET "moderation_status" = 'ISSUE_CONFIRMED'
WHERE EXISTS (
  SELECT 1 FROM "hyperlogue_flags" f
  WHERE f."hyperlogue_id" = h."id"
    AND f."flagged_insight_id" IS NULL
    AND f."status" = 'ISSUE_CONFIRMED'
);--> statement-breakpoint
UPDATE "submissions" s SET "moderation_status" = 'ISSUE_CONFIRMED'
WHERE EXISTS (
  SELECT 1 FROM "hyperlogue_flags" f
  WHERE f."flagged_insight_id" = s."id"
    AND f."status" = 'ISSUE_CONFIRMED'
);--> statement-breakpoint
WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "user_id", COALESCE("flagged_insight_id"::text, 'hyperlogue:' || "hyperlogue_id"::text)
      ORDER BY "created_at" DESC, "id" DESC
    ) AS rn
  FROM "hyperlogue_flags"
)
UPDATE "hyperlogue_flags" f
SET "status" = 'RETRACTED', "updated_at" = now()
FROM ranked r
WHERE f."id" = r."id" AND r.rn > 1 AND f."status" = 'PENDING';--> statement-breakpoint
DO $$
DECLARE
  conflict_count integer;
BEGIN
  SELECT count(*) INTO conflict_count
  FROM (
    SELECT 1
    FROM "hyperlogue_flags"
    WHERE "status" <> 'RETRACTED'
    GROUP BY "user_id", COALESCE("flagged_insight_id"::text, 'hyperlogue:' || "hyperlogue_id"::text)
    HAVING count(*) > 1
  ) duplicates;

  IF conflict_count > 0 THEN
    RAISE EXCEPTION '% member/content pairs still have more than one report that is not RETRACTED (older reports a moderator already decided); resolve them before running this migration', conflict_count;
  END IF;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX "uniq_hyperlogue_flags_user_hyperlogue" ON "hyperlogue_flags" USING btree ("user_id","hyperlogue_id") WHERE "hyperlogue_flags"."flagged_insight_id" IS NULL AND "hyperlogue_flags"."status" <> 'RETRACTED';--> statement-breakpoint
CREATE UNIQUE INDEX "uniq_hyperlogue_flags_user_insight" ON "hyperlogue_flags" USING btree ("user_id","flagged_insight_id") WHERE "hyperlogue_flags"."flagged_insight_id" IS NOT NULL AND "hyperlogue_flags"."status" <> 'RETRACTED';
