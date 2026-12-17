DO $$
BEGIN
  IF (SELECT reltuples FROM pg_class WHERE oid = '"LootPlayer"'::regclass) > 100000
    AND NOT EXISTS (
      SELECT 1 FROM pg_index
      WHERE indrelid = '"LootPlayer"'::regclass
        AND indexrelid = to_regclass('"LootPlayer_playerSnapshotId_lootCreatedAt_lootId_idx"')
        AND indisvalid
    )
  THEN
    RAISE EXCEPTION 'Prepare LootPlayer concurrently first; see apps/api/drizzle/README.md';
  END IF;
END $$;--> statement-breakpoint
SET LOCAL lock_timeout = '3s';--> statement-breakpoint
ALTER TABLE "LootPlayer" ADD COLUMN IF NOT EXISTS "lootCreatedAt" timestamp(3);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "LootPlayer_playerSnapshotId_lootCreatedAt_lootId_idx" ON "LootPlayer" ("playerSnapshotId","lootCreatedAt","lootId");--> statement-breakpoint
DROP INDEX IF EXISTS "LootPlayer_playerSnapshotId_idx";
