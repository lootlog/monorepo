ALTER TABLE "DiscordLiveBoard" ADD COLUMN "digest" text;--> statement-breakpoint
ALTER TABLE "DiscordLiveBoard" ADD COLUMN "leaseToken" text;--> statement-breakpoint
ALTER TABLE "DiscordLiveBoard" ADD COLUMN "leaseUntil" timestamp(3) with time zone;--> statement-breakpoint
ALTER TABLE "DiscordLiveBoard" ADD COLUMN "refreshAt" timestamp(3) with time zone;--> statement-breakpoint
ALTER TABLE "DiscordLiveBoard" ADD COLUMN "buttonAt" timestamp(3) with time zone;--> statement-breakpoint
ALTER TABLE "DiscordLiveBoard" ALTER COLUMN "messageId" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "DiscordLiveBoard" ALTER COLUMN "ownerDiscordId" DROP NOT NULL;