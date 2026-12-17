import { expect, it } from "bun:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readMigrationFiles } from "drizzle-orm/migrator";

const MOVED_TITAN = { templateId: 56_986, runtimeId: 368_337 };

const LEGACY_PLACED_TITAN = 240_524;

const SPAWN_WITHOUT_TEMPLATE = 313_104;

const TIMERS = [
  {
    npcId: MOVED_TITAN.runtimeId,
    npc: { name: "Maddok Magua", templateId: MOVED_TITAN.templateId },
  },
  {
    npcId: LEGACY_PLACED_TITAN,
    npc: { name: "Łowczyni Wspomnień", templateId: LEGACY_PLACED_TITAN },
  },
  { npcId: SPAWN_WITHOUT_TEMPLATE, npc: { name: "Tezcatlipoca" } },
];

const RULES = {
  movedTitan: { npcId: MOVED_TITAN.templateId },
  mixed: {
    npcIds: [SPAWN_WITHOUT_TEMPLATE, MOVED_TITAN.templateId, 999_999],
    npcTemplateIds: [LEGACY_PLACED_TITAN],
  },
  currentSpawn: { npcIds: [MOVED_TITAN.runtimeId] },
  templates: { npcIds: [], npcTemplateIds: [MOVED_TITAN.templateId] },
};

it("turns timer rule ids that name a monster's template into template selections", async () => {
  const database = new PGlite({ extensions: { pg_trgm } });

  try {
    const migrations = readMigrationFiles({
      migrationsFolder: fileURLToPath(
        new URL("../../../drizzle/migrations", import.meta.url),
      ),
    });

    const repairIndex = migrations.findIndex((migration) =>
      migration.sql.some((statement) =>
        statement.includes(`CREATE TEMPORARY TABLE "RuleTemplateNpc"`),
      ),
    );

    if (repairIndex < 0) throw new Error("Rule template repair is missing");

    for (const migration of migrations.slice(0, repairIndex))
      await database.exec(migration.sql.join("\n"));

    await database.exec(`SET session_replication_role = replica`);

    for (const timer of TIMERS) {
      await database.query(
        `INSERT INTO "Timer" ("createdById", "guildId", "npcId", world, "minSpawnTime", "maxSpawnTime", "updatedAt", npc, "timerKey")
         VALUES (1, 'guild', $1, 'aether', now(), now(), now(), $2::jsonb, $3)`,
        [
          timer.npcId,
          JSON.stringify(timer.npc),
          `${timer.npcId}:${timer.npc.name.toLowerCase()}`,
        ],
      );
    }

    for (const [name, filters] of Object.entries(RULES)) {
      await database.query(
        `INSERT INTO "NotificationRule" ("ownerType", "ownerId", "triggerType", "guildId", name, filters, "updatedAt")
         VALUES ('GUILD', 'guild', 'TIMER_BEFORE_SPAWN', 'guild', $1, $2::jsonb, now())`,
        [name, JSON.stringify(filters)],
      );
    }

    await database.exec(`SET session_replication_role = DEFAULT`);

    const readFilters = async () =>
      Object.fromEntries(
        (
          await database.query<{ name: string; filters: unknown }>(
            `SELECT name, filters FROM "NotificationRule"`,
          )
        ).rows.map((row) => [row.name, row.filters]),
      );

    for (const migration of migrations.slice(repairIndex))
      await database.exec(migration.sql.join("\n"));

    const repaired = await readFilters();

    expect(repaired).toEqual({
      movedTitan: { npcIds: [], npcTemplateIds: [MOVED_TITAN.templateId] },
      mixed: {
        npcIds: [SPAWN_WITHOUT_TEMPLATE, 999_999],
        npcTemplateIds: [LEGACY_PLACED_TITAN, MOVED_TITAN.templateId],
      },
      currentSpawn: RULES.currentSpawn,
      templates: RULES.templates,
    });

    await database.exec(migrations[repairIndex]?.sql.join("\n") ?? "");

    expect(await readFilters()).toEqual(repaired);
  } finally {
    await database.close();
  }
});
