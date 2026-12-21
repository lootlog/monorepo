ALTER TYPE "Permission" RENAME TO "Permission_before_events";--> statement-breakpoint
CREATE TYPE "Permission" AS ENUM('OWNER', 'ADMIN', 'LOOTLOG_MANAGE', 'LOOTLOG_ACCESS', 'LOOTLOG_LOOTS_READ', 'LOOTLOG_LOOTS_WRITE', 'LOOTLOG_LOOTS_TITANS_READ', 'LOOTLOG_LOOTS_HEROES_READ', 'LOOTLOG_TIMERS_READ', 'LOOTLOG_TIMERS_WRITE', 'LOOTLOG_TIMERS_RESET', 'LOOTLOG_TIMERS_DELETE', 'LOOTLOG_TIMERS_TITANS_READ', 'LOOTLOG_TIMERS_HEROES_READ', 'LOOTLOG_RESERVATIONS_READ', 'LOOTLOG_RESERVATIONS_WRITE', 'LOOTLOG_CHAT_READ', 'LOOTLOG_CHAT_WRITE', 'LOOTLOG_CHAT_TITANS_READ', 'LOOTLOG_CHAT_HEROES_READ', 'LOOTLOG_NOTIFICATIONS_READ', 'LOOTLOG_NOTIFICATIONS_SEND', 'LOOTLOG_NOTIFICATIONS_TITANS_READ', 'LOOTLOG_NOTIFICATIONS_HEROES_READ', 'LOOTLOG_EVENTS_MANAGE_ASSIGNMENTS','LOOTLOG_EVENTS_MANAGE_WINDOWS','LOOTLOG_EVENTS_SETTLE_WINDOWS','LOOTLOG_EVENTS_MANAGE_POINTS','LOOTLOG_EVENTS_MANAGE_SCORING','LOOTLOG_EVENTS_DELETE','LOOTLOG_EVENTS_MANAGE', 'LOOTLOG_EVENTS_READ', 'LOOTLOG_EVENTS_WRITE', 'LOOTLOG_ONLINE_PLAYERS_READ', 'LOOTLOG_DOCS_READ', 'LOOTLOG_DOCS_WRITE', 'LOOTLOG_LOOTS_ARCHIVE', 'LOOTLOG_PRESENCE_LOCATION_READ', 'LOOTLOG_HERO_SIGHTINGS_READ', 'LOOTLOG_HERO_SIGHTINGS_WRITE', 'LOOTLOG_LOOTS_DRAW');--> statement-breakpoint
ALTER TABLE "Role" ALTER COLUMN "permissions" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "Role" ALTER COLUMN "permissions" TYPE "Permission"[]
USING (CASE WHEN "permissions"::text[] && ARRAY['LOOTLOG_EVENTS_MANAGE','LOOTLOG_MANAGE']
    THEN "permissions"::text[] || ARRAY['LOOTLOG_EVENTS_MANAGE_ASSIGNMENTS','LOOTLOG_EVENTS_MANAGE_WINDOWS','LOOTLOG_EVENTS_SETTLE_WINDOWS','LOOTLOG_EVENTS_MANAGE_SCORING']
    ELSE "permissions"::text[] END)::"Permission"[];--> statement-breakpoint
ALTER TABLE "Role" ALTER COLUMN "permissions" SET DEFAULT '{}'::"Permission"[];--> statement-breakpoint
DROP TYPE "Permission_before_events";--> statement-breakpoint
CREATE TABLE "EventSettlementOutbox" (
	"id" serial PRIMARY KEY,
	"guildId" text NOT NULL,
	"payload" jsonb NOT NULL,
	"lastAttemptAt" timestamp(3),
	"createdAt" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "EventAction" (
	"id" serial PRIMARY KEY,
	"guildId" text NOT NULL,
	"eventId" text NOT NULL,
	"actorId" integer NOT NULL,
	"action" text NOT NULL,
	"heroId" text,
	"at" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "EventScoringRevision" (
	"id" text PRIMARY KEY,
	"eventId" text NOT NULL,
	"config" jsonb NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "EventWindow" (
	"scoringRevisionId" text,
	"id" text PRIMARY KEY,
	"heroNpcId" text NOT NULL,
	"openedAt" timestamp(3) NOT NULL,
	"minSpawnTime" timestamp(3) NOT NULL,
	"maxSpawnTime" timestamp(3) NOT NULL,
	"isFirst" boolean DEFAULT false NOT NULL,
	"expiryAppliedAt" timestamp(3),
	"closedAt" timestamp(3),
	"outcome" text,
	"actorMemberId" integer NOT NULL,
	"resolvedBy" integer,
	"reason" text
);
--> statement-breakpoint
CREATE TABLE "WorldMap" (
	"mapId" integer PRIMARY KEY,
	"data" jsonb NOT NULL,
	"previousData" jsonb
);
--> statement-breakpoint
CREATE INDEX "WorldMap_spawns_idx" ON "WorldMap" USING gin ((jsonb_path_query_array("data", '$.spawns[*].name')) jsonb_path_ops);--> statement-breakpoint
ALTER TABLE "EventHeroKill" ADD COLUMN "scoringRevisionId" text;--> statement-breakpoint
ALTER TABLE "EventHeroKill" ADD COLUMN "verificationDueAt" timestamp(3);--> statement-breakpoint
ALTER TABLE "EventHeroKill" ADD COLUMN "scoringEvidence" jsonb;--> statement-breakpoint
ALTER TABLE "EventHeroKill" ADD COLUMN "outcome" text DEFAULT 'KILL' NOT NULL;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "retiredAt" timestamp(3);--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "npcType" text DEFAULT 'EVENT_HERO' NOT NULL;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "guardMode" text DEFAULT 'ASSIGNED' NOT NULL;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "pointsMultiplier" double precision DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "firstSpawnEligibility" text DEFAULT 'ASSIGNED' NOT NULL;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "firstSpawnPoints" double precision;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "scoringRules" jsonb;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "expiryPolicy" text DEFAULT 'HOLD' NOT NULL;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "settlementPolicy" text DEFAULT 'BOTH' NOT NULL;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "rollover" text DEFAULT 'CLEAR' NOT NULL;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "patrolFreshMinutes" integer DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "lateToleranceMinutes" integer;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ALTER COLUMN "lateToleranceMinutes" SET DEFAULT 60;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "minCharacterLevel" integer;--> statement-breakpoint
ALTER TABLE "EventHeroNpc" ADD COLUMN "maxCharacterLevel" integer;--> statement-breakpoint
ALTER TABLE "EventMapAssignmentHistory" ADD COLUMN "acceptedRelief" boolean;--> statement-breakpoint
ALTER TABLE "EventMapAssignmentHistory" ALTER COLUMN "acceptedRelief" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "EventMap" ADD COLUMN "retiredAt" timestamp(3);--> statement-breakpoint
ALTER TABLE "EventMap" ADD COLUMN "spotOverrides" jsonb;--> statement-breakpoint
ALTER TABLE "_EventMapToMember" ADD COLUMN "reconfirmBy" timestamp(3);--> statement-breakpoint
ALTER TABLE "_EventMapToMember" ADD COLUMN "reliefId" text;--> statement-breakpoint
ALTER TABLE "_EventMapToMember" ADD COLUMN "reliefTo" integer;--> statement-breakpoint
ALTER TABLE "_EventMapToMember" ADD COLUMN "reliefExpiresAt" timestamp(3);--> statement-breakpoint
ALTER TABLE "EventPresenceLog" ADD COLUMN "sessionId" text;--> statement-breakpoint
ALTER TABLE "EventPresenceLog" ADD COLUMN "characterId" integer;--> statement-breakpoint
ALTER TABLE "EventPresenceLog" ADD COLUMN "characterLevel" integer;--> statement-breakpoint
ALTER TABLE "EventPresenceLog" ADD COLUMN "disconnected" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "EventPresenceLog" ADD COLUMN "eligible" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "EventPresenceLog"
SET "endedAt" = greatest("startedAt", transaction_timestamp() AT TIME ZONE 'UTC')
WHERE "endedAt" IS NULL;--> statement-breakpoint
ALTER TABLE "Event" ADD COLUMN "status" text DEFAULT 'PUBLISHED' NOT NULL;--> statement-breakpoint
ALTER TABLE "Event" ADD COLUMN "rankingPeriod" text DEFAULT 'LIFETIME' NOT NULL;--> statement-breakpoint
ALTER TABLE "Event" ADD COLUMN "signupOpensAt" timestamp(3);--> statement-breakpoint
CREATE INDEX "EventSettlementOutbox_lastAttemptAt_id_idx" ON "EventSettlementOutbox" ("lastAttemptAt" NULLS FIRST,"id");--> statement-breakpoint
CREATE INDEX "EventAction_eventId_id_idx" ON "EventAction" ("eventId","id");--> statement-breakpoint
CREATE INDEX "EventHeroKill_verificationDueAt_idx" ON "EventHeroKill" ("verificationDueAt") WHERE "verificationDueAt" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "EventPresenceLog_session_start" ON "EventPresenceLog" ("mapId","memberId","sessionId","startedAt") WHERE "sessionId" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "EventScoringRevision_eventId" ON "EventScoringRevision" ("eventId");--> statement-breakpoint
CREATE UNIQUE INDEX "EventWindow_active" ON "EventWindow" ("heroNpcId") WHERE "closedAt" IS NULL AND "outcome" IS NULL;--> statement-breakpoint
CREATE INDEX "EventWindow_history" ON "EventWindow" ("heroNpcId","openedAt");--> statement-breakpoint
ALTER TABLE "EventSettlementOutbox" ADD CONSTRAINT "EventSettlementOutbox_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "EventAction" ADD CONSTRAINT "EventAction_guildId_Guild_id_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "EventHeroKill" ADD CONSTRAINT "EventHeroKill_scoringRevisionId_EventScoringRevision_id_fkey" FOREIGN KEY ("scoringRevisionId") REFERENCES "EventScoringRevision"("id");--> statement-breakpoint
ALTER TABLE "EventScoringRevision" ADD CONSTRAINT "EventScoringRevision_eventId_Event_id_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "EventWindow" ADD CONSTRAINT "EventWindow_scoringRevisionId_EventScoringRevision_id_fkey" FOREIGN KEY ("scoringRevisionId") REFERENCES "EventScoringRevision"("id");--> statement-breakpoint
ALTER TABLE "EventWindow" ADD CONSTRAINT "EventWindow_heroNpcId_EventHeroNpc_id_fkey" FOREIGN KEY ("heroNpcId") REFERENCES "EventHeroNpc"("id") ON DELETE CASCADE;
--> statement-breakpoint
WITH RECURSIVE hashes(id, pos, hash) AS (
 SELECT id, 0, 0::bigint FROM "EventHeroNpc" WHERE "npcId" IS NULL
 UNION ALL
 SELECT id,pos+1, (hash*31 + ascii(substr(id,pos+1,1))) & 4294967295::bigint FROM hashes WHERE pos<least(length(id),256)
), identities AS (
 SELECT id,-greatest(1,abs(CASE WHEN hash>2147483647 THEN hash-4294967296 ELSE hash END)) AS synthetic FROM hashes WHERE pos=least(length(id),256)
), candidates AS (
 SELECT DISTINCT ON (h.id,t."npcId") h.id AS target, h."eventId" AS event, t."timerKey" AS timer,
        coalesce(t."windowOpenedAt",t."updatedAt") AS opened,
        t."minSpawnTime" AS minimum, t."maxSpawnTime" AS maximum, t."createdById" AS actor,
        CASE WHEN h."npcId"=t."npcId" THEN 0
             WHEN t."npcId"=i.synthetic THEN 1
             WHEN t.npc->>'name'=h."npcName" THEN 2
             ELSE 3 END AS priority
 FROM "EventHeroNpc" h
 JOIN "Event" e ON e.id=h."eventId"
 LEFT JOIN identities i ON i.id=h.id
 JOIN "Timer" t ON t."guildId"=e."guildId" AND t.world=e.world
 WHERE t."deletedAt" IS NULL AND (e."endsAt" IS NULL OR e."endsAt">now())
   AND (e."startsAt" IS NULL OR t."maxSpawnTime">=e."startsAt")
   AND (h."npcId"=t."npcId" OR (h."npcId" IS NULL AND (
     t."npcId"=i.synthetic OR (
       t."npcId">0 AND lower(t.npc->>'name')=lower(h."npcName")
       AND (h."npcLvl" IS NULL OR t.npc->>'lvl' IS NULL OR t.npc->>'lvl'=h."npcLvl"::text)
       AND (t.npc->>'type' IS NULL OR t.npc->>'type' IN ('HERO','EVENT_HERO'))
     )
   )))
 ORDER BY h.id,t."npcId",t."updatedAt" DESC,t."timerKey"
), preferred AS (
 SELECT *,min(priority) OVER (PARTITION BY target) AS best_for_target,
          min(priority) OVER (PARTITION BY event,timer) AS best_for_timer
 FROM candidates
), matches AS (
 SELECT *,count(*) OVER (PARTITION BY target) AS timers,
          count(*) OVER (PARTITION BY event,timer) AS targets
 FROM preferred WHERE priority=best_for_target AND priority=best_for_timer
)
INSERT INTO "EventWindow" ("id","heroNpcId","openedAt","minSpawnTime","maxSpawnTime","actorMemberId")
SELECT gen_random_uuid()::text,target,opened,minimum,maximum,actor
FROM matches WHERE timers=1 AND targets=1;
