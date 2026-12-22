WITH expired AS (
 UPDATE "EventWindow"
 SET "closedAt" = now() AT TIME ZONE 'UTC',
     "outcome" = 'CANCELLED',
     "reason" = 'Expired before event windows were introduced'
 WHERE "closedAt" IS NULL
   AND "outcome" IS NULL
   AND substr("id", 15, 1) = '4'
   AND "maxSpawnTime" < (now() AT TIME ZONE 'UTC') - interval '1 day'
 RETURNING "heroNpcId", "maxSpawnTime"
)
UPDATE "EventMapCoverageGap" gap
SET "endedAt" = greatest(gap."startedAt", expired."maxSpawnTime"),
    "durationSeconds" = round(extract(epoch FROM greatest(gap."startedAt", expired."maxSpawnTime") - gap."startedAt"))
FROM expired
WHERE gap."heroNpcId" = expired."heroNpcId" AND gap."endedAt" IS NULL;
