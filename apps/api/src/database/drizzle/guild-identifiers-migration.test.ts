import { expect, it } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { migratedDatabaseOptions } from "../../../test/migrated-database.js";

it("keeps loot ownership, pending deliveries and shared year summaries through the Guild rename", async () => {
  const database = new PGlite({ extensions: { pg_trgm } });

  try {
    const migrations = readMigrationFiles(migratedDatabaseOptions);

    const renameIndex = migrations.findIndex((migration) =>
      migration.name.endsWith("_guild_identifiers"),
    );

    if (renameIndex < 0) throw new Error("Guild migration is missing");

    for (const migration of migrations.slice(0, renameIndex))
      await database.exec(migration.sql.join("\n"));

    await database.exec(`
      INSERT INTO "Guild" (id, name, "ownerId", "updatedAt") VALUES ('g', 'Organization', 'owner', now());
      INSERT INTO "Member" (id, "userId", "guildId", name, "updatedAt") VALUES (10, 'u', 'g', 'Member', now());
      INSERT INTO "Loot" (id, "uniqueId", world, "gameVersion", source, location, "updatedAt")
      VALUES (100, 'kept', 'test', 'pl', 'FIGHT', 'Map', now());
      INSERT INTO "OrganizationLootRecord" ("lootId", "guildId", "updatedAt", "lootWorld", "lootCreatedAt", "lootRarityMask", "npcTypeMask", "npcVisibility")
      VALUES (100, 'g', now(), 'test', now(), 0, 0, '{}');
      INSERT INTO "LootSubmission" ("organizationLootRecordId", "memberId", "updatedAt") SELECT id, 10, now() FROM "OrganizationLootRecord";
      INSERT INTO "LootPublicationOutbox" (id, "lootId", "organizationIds", payload) VALUES (19, 100, ARRAY['g'], '{"kind":"cache"}');
      INSERT INTO "UserWrapped" ("userId", year, payload, "shareToken", "computedAt") VALUES
        ('u', 2025, '{"loots":{"organizationLegendRank":null}}', null, now()),
        ('u', 2026, '{"loots":{"total":3,"organizationLegendRank":{"organization":"Organization","place":2}}}', 'public-token', now());
      INSERT INTO "GuildWrapped" ("guildId", year, "visibilityKey", payload, "computedAt")
      VALUES ('g', 2026, 'visible', '{"standing":{"percentile":42,"organizations":12}}', now());
      INSERT INTO "NotificationRule" (id,"ownerType","ownerId","triggerType","updatedAt") VALUES (1,'USER','u','SCHEDULED_MESSAGE', now());
      INSERT INTO "NotificationTarget" (id,"ownerType","ownerId",provider,"targetType","externalId","updatedAt") VALUES (1,'USER','u','DISCORD','DM','dm',now());
      INSERT INTO "NotificationJob" (id,"ruleId","targetId","ownerType","ownerId","jobKind","scheduledFor","idempotencyKey","sourceEntityType","payloadSnapshot","updatedAt")
      VALUES ('job',1,1,'USER','u','SCHEDULED',now(),'same-key','reservation','{"source":"reservation-reminder","organizationName":"Organization"}',now());
    `);

    await database.exec(migrations[renameIndex]!.sql.join("\n"));

    expect(
      (
        await database.query(`
      SELECT r."guildId", s."memberId", o.id, o."guildIds", o.payload
      FROM "GuildLootRecord" r
      JOIN "LootSubmission" s ON s."guildLootRecordId" = r.id
      JOIN "LootPublicationOutbox" o ON o."lootId" = r."lootId"
    `)
      ).rows,
    ).toEqual([
      {
        guildId: "g",
        memberId: 10,
        id: 19,
        guildIds: ["g"],
        payload: { kind: "cache" },
      },
    ]);

    expect(
      (
        await database.query(
          `SELECT "shareToken", payload FROM "UserWrapped" ORDER BY year`,
        )
      ).rows,
    ).toEqual([
      { shareToken: null, payload: { loots: { guildLegendRank: null } } },
      {
        shareToken: "public-token",
        payload: {
          loots: {
            total: 3,
            guildLegendRank: { guild: "Organization", place: 2 },
          },
        },
      },
    ]);
    expect(
      (
        await database.query(
          `SELECT payload FROM "GuildWrapped" WHERE "guildId" = 'g'`,
        )
      ).rows,
    ).toEqual([{ payload: { standing: { percentile: 42, guilds: 12 } } }]);
    expect(
      (
        await database.query(
          `SELECT "payloadSnapshot" FROM "NotificationJob" WHERE "idempotencyKey" = 'same-key'`,
        )
      ).rows,
    ).toEqual([
      {
        payloadSnapshot: {
          source: "reservation-reminder",
          guildName: "Organization",
        },
      },
    ]);
  } finally {
    await database.close();
  }
});
