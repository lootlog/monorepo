CREATE TYPE "HeroRunOutcome" AS ENUM('EMPTY', 'FOUND', 'INTERRUPTED', 'KILLED');--> statement-breakpoint
CREATE TABLE "HeroRunMember" (
	"runId" integer,
	"memberId" integer,
	"joinedAt" timestamp(3) NOT NULL,
	"leftAt" timestamp(3),
	"visitedMaps" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "HeroRunMember_pkey" PRIMARY KEY("runId","memberId")
);
--> statement-breakpoint
CREATE TABLE "HeroRun" (
	"id" serial PRIMARY KEY,
	"guildId" text NOT NULL,
	"world" text NOT NULL,
	"heroKey" text NOT NULL,
	"heroName" text NOT NULL,
	"heroLvl" integer NOT NULL,
	"maps" jsonb NOT NULL,
	"startedAt" timestamp(3) NOT NULL,
	"lastActivityAt" timestamp(3) NOT NULL,
	"endedAt" timestamp(3),
	"outcome" "HeroRunOutcome",
	"foundById" integer,
	"scored" boolean DEFAULT false NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL,
	CONSTRAINT "HeroRun_ended_check" CHECK (("endedAt" IS NULL) = ("outcome" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "HeroRunVisit" (
	"runId" integer,
	"mapId" integer,
	"memberId" integer NOT NULL,
	"visitedAt" timestamp(3) NOT NULL,
	CONSTRAINT "HeroRunVisit_pkey" PRIMARY KEY("runId","mapId")
);
--> statement-breakpoint
CREATE INDEX "HeroRunMember_memberId_idx" ON "HeroRunMember" ("memberId");--> statement-breakpoint
CREATE UNIQUE INDEX "HeroRun_open_guildId_world_heroKey_key" ON "HeroRun" ("guildId","world","heroKey") WHERE "endedAt" IS NULL;--> statement-breakpoint
CREATE INDEX "HeroRun_guildId_world_heroKey_id_idx" ON "HeroRun" ("guildId","world","heroKey","id");--> statement-breakpoint
CREATE INDEX "HeroRun_guildId_world_endedAt_idx" ON "HeroRun" ("guildId","world","endedAt");--> statement-breakpoint
CREATE INDEX "HeroRun_foundById_idx" ON "HeroRun" ("foundById");--> statement-breakpoint
CREATE INDEX "HeroRunVisit_memberId_idx" ON "HeroRunVisit" ("memberId");--> statement-breakpoint
ALTER TABLE "HeroRunMember" ADD CONSTRAINT "HeroRunMember_runId_fkey" FOREIGN KEY ("runId") REFERENCES "HeroRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "HeroRunMember" ADD CONSTRAINT "HeroRunMember_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "HeroRun" ADD CONSTRAINT "HeroRun_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE RESTRICT ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "HeroRun" ADD CONSTRAINT "HeroRun_foundById_fkey" FOREIGN KEY ("foundById") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "HeroRunVisit" ADD CONSTRAINT "HeroRunVisit_runId_fkey" FOREIGN KEY ("runId") REFERENCES "HeroRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "HeroRunVisit" ADD CONSTRAINT "HeroRunVisit_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;