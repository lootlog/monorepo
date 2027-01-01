DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "apikey"
    WHERE "metadata"::jsonb ? 'guildIds'
  ) THEN
    RAISE EXCEPTION 'Unexpected guildIds in existing API key grants';
  END IF;
END $$;
--> statement-breakpoint
UPDATE "apikey"
SET "metadata" = (
  ("metadata"::jsonb - 'organizationIds') ||
  jsonb_build_object('guildIds', "metadata"::jsonb -> 'organizationIds')
)::text
WHERE jsonb_typeof("metadata"::jsonb) = 'object'
  AND "metadata"::jsonb ? 'organizationIds';
