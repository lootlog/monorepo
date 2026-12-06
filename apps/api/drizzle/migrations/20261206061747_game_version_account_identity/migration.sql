DROP INDEX "UserMargonemAccount_accountId_verifiedAt_idx";--> statement-breakpoint
DELETE FROM "UserMargonemAccount" WHERE "verifiedAt" >= '2026-12-06 06:19:00';--> statement-breakpoint
ALTER TABLE "CharacterAura" ADD COLUMN "gameVersion" "GameVersion" DEFAULT 'pl'::"GameVersion";--> statement-breakpoint
ALTER TABLE "UserMargonemAccount" ADD COLUMN "gameVersion" "GameVersion" DEFAULT 'pl'::"GameVersion";--> statement-breakpoint
ALTER TABLE "UserMargonemAccount" DROP CONSTRAINT "UserMargonemAccount_pkey";--> statement-breakpoint
ALTER TABLE "UserMargonemAccount" ADD CONSTRAINT "UserMargonemAccount_pkey" PRIMARY KEY("userId","gameVersion","accountId");--> statement-breakpoint
ALTER TABLE "CharacterAura" DROP CONSTRAINT "CharacterAura_pkey";--> statement-breakpoint
ALTER TABLE "CharacterAura" ADD CONSTRAINT "CharacterAura_pkey" PRIMARY KEY("gameVersion","accountId","characterId");--> statement-breakpoint
CREATE INDEX "UserMargonemAccount_gameVersion_accountId_verifiedAt_idx" ON "UserMargonemAccount" ("gameVersion","accountId","verifiedAt" DESC NULLS LAST);