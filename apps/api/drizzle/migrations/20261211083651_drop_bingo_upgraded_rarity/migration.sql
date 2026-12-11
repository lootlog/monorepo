UPDATE "BingoTile"
SET "conditionKind" = 'MANUAL',
  "condition" = jsonb_build_object(
    'kind', 'MANUAL',
    'targetCount', "condition" -> 'targetCount'
  )
WHERE "conditionKind" = 'LOOT'
  AND "condition" -> 'rarities' ? 'UPGRADED'
  AND ("condition" -> 'rarities') - 'UPGRADED' = '[]'::jsonb;
--> statement-breakpoint
UPDATE "BingoTile"
SET "condition" = jsonb_set(
  "condition",
  '{rarities}',
  ("condition" -> 'rarities') - 'UPGRADED'
)
WHERE "conditionKind" = 'LOOT'
  AND "condition" -> 'rarities' ? 'UPGRADED';
