ALTER TABLE "battle_warriors" ADD COLUMN "attacks" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "battle_warriors" ADD COLUMN "attacksReceived" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "battle_warriors" ADD COLUMN "periodicDamageDealt" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "battle_warriors" ADD COLUMN "estimatedGroupHealing" integer DEFAULT 0 NOT NULL;