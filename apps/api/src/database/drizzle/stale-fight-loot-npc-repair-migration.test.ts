import { expect, it } from "bun:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { refreshGuildLootRecordFactsSql } from "../../../test/loot-fixtures.js";

const ZORIN_HALL = "Sala Mroźnych Szeptów";

const FURION_HALL = "Sala Mroźnych Strzał";

const BEFORE_INCIDENT = "2026-07-20 12:00";

const DURING_INCIDENT = "2026-07-21 23:30";

const NPCS = {
  zorin: { name: "Zorin", lvl: 300 },
  furion: { name: "Furion", lvl: 300 },
  wraith: { name: "Leśne Widmo", lvl: 40 },
} as const;

const ITEMS = {
  zorinAxe: 1,
  furionTouch: 2,
  unknownTrinket: 3,
} as const;

type Fight = {
  readonly npc: keyof typeof NPCS;
  readonly location: string;
  readonly at: string;
  readonly item: keyof typeof ITEMS;
};

it("credits a loot named after the previous battle to the monster of its location", async () => {
  const database = new PGlite({ extensions: { pg_trgm } });

  try {
    const migrations = readMigrationFiles({
      migrationsFolder: fileURLToPath(
        new URL("../../../drizzle/migrations", import.meta.url),
      ),
    });

    const repairIndex = migrations.findIndex((migration) =>
      migration.sql.some((statement) =>
        statement.includes('CREATE TEMPORARY TABLE "StaleNpcRepair"'),
      ),
    );

    if (repairIndex < 0) throw new Error("Stale NPC repair is missing");

    for (const migration of migrations.slice(0, repairIndex))
      await database.exec(migration.sql.join("\n"));

    await database.exec(
      `INSERT INTO "Guild" (id, name, "ownerId", "updatedAt") VALUES ('guild', 'Guild', 'owner', now())`,
    );

    for (const [key, npc] of Object.entries(NPCS))
      await database.query(
        `INSERT INTO "NpcSnapshot" ("npcId", name, type, lvl, "gameVersion", "snapshotHash")
         VALUES ($1, $2, 'ELITE2', $3, 'pl', $4)`,
        [Object.keys(NPCS).indexOf(key) + 1, npc.name, npc.lvl, key],
      );

    for (const [key, itemId] of Object.entries(ITEMS))
      await database.query(
        `INSERT INTO "ItemSnapshot" ("itemId", "statsHash", name, icon, "statRaw", "statsSnapshot", rarity, "gameVersion", "snapshotHash")
         VALUES ($1, $2, $2, 'icon.gif', '', '{}', 'HEROIC', 'pl', $2)`,
        [itemId, key],
      );

    const recordFight = async (fight: Fight) => {
      const loot = await database.query<{ id: number }>(
        `INSERT INTO "Loot" ("uniqueId", world, source, location, "createdAt", "updatedAt", "gameVersion")
         VALUES (gen_random_uuid()::text, 'fobos', 'FIGHT', $1, $2, $2, 'pl') RETURNING id`,
        [fight.location, fight.at],
      );

      const lootId = loot.rows[0]?.id;

      if (lootId === undefined) throw new Error("Loot was not recorded");

      await database.query(
        `INSERT INTO "LootNpc" ("lootId", "npcSnapshotId")
         SELECT $1, id FROM "NpcSnapshot" WHERE "snapshotHash" = $2`,
        [lootId, fight.npc],
      );
      await database.query(
        `INSERT INTO "LootItem" ("lootId", "itemSnapshotId", hid)
         SELECT $1, id, 'hid' FROM "ItemSnapshot" WHERE "snapshotHash" = $2`,
        [lootId, fight.item],
      );
      await database.query(
        `INSERT INTO "OrganizationLootRecord" ("lootId", "guildId", "updatedAt", "lootWorld", "lootCreatedAt", "lootRarityMask", "npcTypeMask", "npcVisibility")
         VALUES ($1, 'guild', now(), 'fobos', $2, 0, 0, '{}')`,
        [lootId, fight.at],
      );

      return lootId;
    };

    for (let fight = 0; fight < 3; fight += 1) {
      await recordFight({
        npc: "zorin",
        location: ZORIN_HALL,
        at: BEFORE_INCIDENT,
        item: "zorinAxe",
      });
      await recordFight({
        npc: "furion",
        location: FURION_HALL,
        at: BEFORE_INCIDENT,
        item: "furionTouch",
      });
    }

    const stale = await recordFight({
      npc: "wraith",
      location: FURION_HALL,
      at: DURING_INCIDENT,
      item: "furionTouch",
    });

    const genuine = await recordFight({
      npc: "zorin",
      location: ZORIN_HALL,
      at: DURING_INCIDENT,
      item: "zorinAxe",
    });

    const unexplained = await recordFight({
      npc: "zorin",
      location: FURION_HALL,
      at: DURING_INCIDENT,
      item: "unknownTrinket",
    });

    await database.exec(
      refreshGuildLootRecordFactsSql.replaceAll(
        '"GuildLootRecord"',
        '"OrganizationLootRecord"',
      ),
    );

    for (const migration of migrations.slice(repairIndex))
      await database.exec(migration.sql.join("\n"));

    const credited = await database.query<{
      lootId: number;
      name: string;
      npcVisibility: string;
    }>(
      `SELECT "LootNpc"."lootId", "NpcSnapshot".name, "GuildLootRecord"."npcVisibility"::text AS "npcVisibility"
       FROM "LootNpc"
       INNER JOIN "NpcSnapshot" ON "NpcSnapshot".id = "LootNpc"."npcSnapshotId"
       INNER JOIN "GuildLootRecord" ON "GuildLootRecord"."lootId" = "LootNpc"."lootId"
       WHERE "LootNpc"."lootId" = ANY($1)
       ORDER BY "LootNpc"."lootId"`,
      [[stale, genuine, unexplained]],
    );

    expect(credited.rows).toEqual([
      { lootId: stale, name: "Furion", npcVisibility: "{[300,301)}" },
      { lootId: genuine, name: "Zorin", npcVisibility: "{[300,301)}" },
      { lootId: unexplained, name: "Zorin", npcVisibility: "{[300,301)}" },
    ]);
  } finally {
    await database.close();
  }
});
