DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_index WHERE NOT "indisvalid" AND "indexrelid" = to_regclass('"OrganizationLootRecord_lootCreatedAt_brin_idx"')
  ) THEN
    RAISE EXCEPTION 'OrganizationLootRecord_lootCreatedAt_brin_idx is invalid; drop and rebuild it concurrently, see apps/api/drizzle/README.md';
  END IF;

  IF (SELECT "reltuples" FROM pg_class WHERE "oid" = '"OrganizationLootRecord"'::regclass) > 100000
    AND to_regclass('"OrganizationLootRecord_lootCreatedAt_brin_idx"') IS NULL
  THEN
    RAISE EXCEPTION 'Build OrganizationLootRecord_lootCreatedAt_brin_idx concurrently first; see apps/api/drizzle/README.md';
  END IF;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "OrganizationLootRecord_lootCreatedAt_brin_idx" ON "OrganizationLootRecord" USING brin ("lootCreatedAt") WITH (pages_per_range=16, autosummarize=on);
