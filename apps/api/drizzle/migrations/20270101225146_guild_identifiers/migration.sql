ALTER TYPE "OrganizationOperatorAction" RENAME TO "GuildOperatorAction";--> statement-breakpoint
ALTER TABLE "OrganizationAnnouncement" RENAME TO "GuildAnnouncement";--> statement-breakpoint
ALTER TABLE "OrganizationOperatorAudit" RENAME TO "GuildOperatorAudit";--> statement-breakpoint
ALTER TABLE "OrganizationLootRecord" RENAME TO "GuildLootRecord";--> statement-breakpoint
ALTER TABLE "OrganizationEntitlement" RENAME TO "GuildEntitlement";--> statement-breakpoint
ALTER TABLE "LootPublicationOutbox" RENAME COLUMN "organizationIds" TO "guildIds";--> statement-breakpoint
ALTER TABLE "LootComment" RENAME COLUMN "organizationLootRecordId" TO "guildLootRecordId";--> statement-breakpoint
ALTER TABLE "LootDraw" RENAME COLUMN "organizationLootRecordId" TO "guildLootRecordId";--> statement-breakpoint
ALTER TABLE "LootLike" RENAME COLUMN "organizationLootRecordId" TO "guildLootRecordId";--> statement-breakpoint
ALTER TABLE "LootMapPlayer" RENAME COLUMN "organizationLootRecordId" TO "guildLootRecordId";--> statement-breakpoint
ALTER TABLE "LootSubmission" RENAME COLUMN "organizationLootRecordId" TO "guildLootRecordId";--> statement-breakpoint
ALTER TABLE "GuildAnnouncement" RENAME CONSTRAINT "OrganizationAnnouncement_text_length_check" TO "GuildAnnouncement_text_length_check";--> statement-breakpoint
ALTER INDEX "OrganizationOperatorAudit_guildId_createdAt_idx" RENAME TO "GuildOperatorAudit_guildId_createdAt_idx";--> statement-breakpoint
ALTER INDEX "OrganizationOperatorAudit_createdAt_idx" RENAME TO "GuildOperatorAudit_createdAt_idx";--> statement-breakpoint
ALTER INDEX "OrganizationLootRecord_guildId_lootId_key" RENAME TO "GuildLootRecord_guildId_lootId_key";--> statement-breakpoint
ALTER INDEX "OrganizationLootRecord_lootId_idx" RENAME TO "GuildLootRecord_lootId_idx";--> statement-breakpoint
ALTER INDEX "OrganizationLootRecord_guildId_world_lootId_page_active_idx" RENAME TO "GuildLootRecord_guildId_world_lootId_page_active_idx";--> statement-breakpoint
ALTER INDEX "OrganizationLootRecord_lootCreatedAt_brin_idx" RENAME TO "GuildLootRecord_lootCreatedAt_brin_idx";--> statement-breakpoint
ALTER INDEX "OrganizationLootRecord_createdAt_brin_idx" RENAME TO "GuildLootRecord_createdAt_brin_idx";--> statement-breakpoint
ALTER INDEX "OrganizationLootRecord_archivedByMemberId_notnull_idx" RENAME TO "GuildLootRecord_archivedByMemberId_notnull_idx";--> statement-breakpoint
ALTER INDEX "LootComment_organizationLootRecordId_createdAt_idx" RENAME TO "LootComment_guildLootRecordId_createdAt_idx";--> statement-breakpoint
ALTER INDEX "LootDraw_organizationLootRecordId_createdAt_idx" RENAME TO "LootDraw_guildLootRecordId_createdAt_idx";--> statement-breakpoint
ALTER INDEX "LootDraw_organizationLootRecordId_itemHid_active_key" RENAME TO "LootDraw_guildLootRecordId_itemHid_active_key";--> statement-breakpoint
ALTER TABLE "GuildAnnouncement" RENAME CONSTRAINT "OrganizationAnnouncement_guildId_fkey" TO "GuildAnnouncement_guildId_fkey";--> statement-breakpoint
ALTER TABLE "GuildOperatorAudit" RENAME CONSTRAINT "OrganizationOperatorAudit_guildId_fkey" TO "GuildOperatorAudit_guildId_fkey";--> statement-breakpoint
ALTER TABLE "GuildLootRecord" RENAME CONSTRAINT "OrganizationLootRecord_lootId_fkey" TO "GuildLootRecord_lootId_fkey";--> statement-breakpoint
ALTER TABLE "GuildLootRecord" RENAME CONSTRAINT "OrganizationLootRecord_guildId_fkey" TO "GuildLootRecord_guildId_fkey";--> statement-breakpoint
ALTER TABLE "GuildLootRecord" RENAME CONSTRAINT "OrganizationLootRecord_archivedByMemberId_fkey" TO "GuildLootRecord_archivedByMemberId_fkey";--> statement-breakpoint
ALTER TABLE "LootComment" RENAME CONSTRAINT "LootComment_organizationLootRecordId_fkey" TO "LootComment_guildLootRecordId_fkey";--> statement-breakpoint
ALTER TABLE "LootDraw" RENAME CONSTRAINT "LootDraw_organizationLootRecordId_fkey" TO "LootDraw_guildLootRecordId_fkey";--> statement-breakpoint
ALTER TABLE "LootLike" RENAME CONSTRAINT "LootLike_organizationLootRecordId_fkey" TO "LootLike_guildLootRecordId_fkey";--> statement-breakpoint
ALTER TABLE "LootMapPlayer" RENAME CONSTRAINT "LootMapPlayer_organizationLootRecordId_fkey" TO "LootMapPlayer_guildLootRecordId_fkey";--> statement-breakpoint
ALTER TABLE "LootSubmission" RENAME CONSTRAINT "LootSubmission_organizationLootRecordId_fkey" TO "LootSubmission_guildLootRecordId_fkey";--> statement-breakpoint
ALTER TABLE "GuildEntitlement" RENAME CONSTRAINT "OrganizationEntitlement_guildId_fkey" TO "GuildEntitlement_guildId_fkey";--> statement-breakpoint
ALTER SEQUENCE "OrganizationLootRecord_id_seq" RENAME TO "GuildLootRecord_id_seq";--> statement-breakpoint
ALTER SEQUENCE "OrganizationOperatorAudit_id_seq" RENAME TO "GuildOperatorAudit_id_seq";--> statement-breakpoint
ALTER TABLE "GuildAnnouncement" RENAME CONSTRAINT "OrganizationAnnouncement_pkey" TO "GuildAnnouncement_pkey";--> statement-breakpoint
ALTER TABLE "GuildOperatorAudit" RENAME CONSTRAINT "OrganizationOperatorAudit_pkey" TO "GuildOperatorAudit_pkey";--> statement-breakpoint
ALTER TABLE "GuildLootRecord" RENAME CONSTRAINT "OrganizationLootRecord_pkey" TO "GuildLootRecord_pkey";--> statement-breakpoint
ALTER TABLE "GuildEntitlement" RENAME CONSTRAINT "OrganizationEntitlement_pkey" TO "GuildEntitlement_pkey";--> statement-breakpoint
DO $$
DECLARE
  item record;
BEGIN
  FOR item IN
    SELECT conrelid::regclass AS relation, conname
    FROM pg_constraint
    WHERE contype = 'n'
      AND connamespace = 'public'::regnamespace
      AND conrelid IN (
        '"GuildAnnouncement"'::regclass, '"GuildOperatorAudit"'::regclass,
        '"GuildLootRecord"'::regclass, '"GuildEntitlement"'::regclass,
        '"LootComment"'::regclass, '"LootDraw"'::regclass, '"LootLike"'::regclass,
        '"LootMapPlayer"'::regclass, '"LootSubmission"'::regclass, '"LootPublicationOutbox"'::regclass
      )
      AND conname ILIKE '%organization%'
  LOOP
    EXECUTE format('ALTER TABLE %s RENAME CONSTRAINT %I TO %I', item.relation, item.conname,
      replace(replace(item.conname, 'Organization', 'Guild'), 'organization', 'guild'));
  END LOOP;
END $$;--> statement-breakpoint
UPDATE "UserWrapped"
SET payload = jsonb_set(
  payload #- '{loots,organizationLegendRank}',
  '{loots,guildLegendRank}',
  CASE WHEN (payload #> '{loots,organizationLegendRank}') ? 'organization' THEN
    ((payload #> '{loots,organizationLegendRank}') - 'organization')
      || jsonb_build_object('guild', payload #> '{loots,organizationLegendRank,organization}')
  ELSE payload #> '{loots,organizationLegendRank}' END
)
WHERE (payload -> 'loots') ? 'organizationLegendRank';--> statement-breakpoint
UPDATE "GuildWrapped"
SET payload = jsonb_set(
  payload #- '{standing,organizations}',
  '{standing,guilds}',
  payload #> '{standing,organizations}'
)
WHERE (payload -> 'standing') ? 'organizations';--> statement-breakpoint
UPDATE "NotificationJob"
SET "payloadSnapshot" = ("payloadSnapshot" - 'organizationName')
  || jsonb_build_object('guildName', "payloadSnapshot" -> 'organizationName')
WHERE "sourceEntityType" = 'reservation'
  AND "payloadSnapshot" ->> 'source' = 'reservation-reminder'
  AND "payloadSnapshot" ? 'organizationName';
