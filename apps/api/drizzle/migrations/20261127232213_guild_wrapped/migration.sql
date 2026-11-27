CREATE TABLE "GuildWrapped" (
	"guildId" text,
	"year" integer,
	"visibilityKey" text,
	"payload" jsonb NOT NULL,
	"computedAt" timestamp(3) with time zone NOT NULL,
	CONSTRAINT "GuildWrapped_pkey" PRIMARY KEY("guildId","year","visibilityKey")
);
--> statement-breakpoint
ALTER TABLE "GuildWrapped" ADD CONSTRAINT "GuildWrapped_guildId_Guild_id_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;