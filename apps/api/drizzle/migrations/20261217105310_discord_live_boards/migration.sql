CREATE TABLE "DiscordLiveBoard" (
	"id" serial PRIMARY KEY,
	"guildId" text NOT NULL,
	"channelId" text NOT NULL,
	"messageId" text NOT NULL,
	"kind" text NOT NULL,
	"world" text,
	"ownerDiscordId" text NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "DiscordLiveBoard_channelId_kind_key" ON "DiscordLiveBoard" ("channelId","kind");--> statement-breakpoint
CREATE INDEX "DiscordLiveBoard_guildId_idx" ON "DiscordLiveBoard" ("guildId");--> statement-breakpoint
ALTER TABLE "DiscordLiveBoard" ADD CONSTRAINT "DiscordLiveBoard_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;