CREATE TABLE "HeroSpotVisit" (
	"guildId" text,
	"world" text,
	"heroName" text,
	"heroLvl" integer NOT NULL,
	"mapId" integer,
	"mapName" text NOT NULL,
	"x" integer,
	"y" integer,
	"memberId" integer NOT NULL,
	"visitedAt" timestamp(3) NOT NULL,
	CONSTRAINT "HeroSpotVisit_pkey" PRIMARY KEY("guildId","world","heroName","mapId","x","y")
);
--> statement-breakpoint
CREATE INDEX "HeroSpotVisit_memberId_idx" ON "HeroSpotVisit" ("memberId");--> statement-breakpoint
ALTER TABLE "HeroSpotVisit" ADD CONSTRAINT "HeroSpotVisit_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "HeroSpotVisit" ADD CONSTRAINT "HeroSpotVisit_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;