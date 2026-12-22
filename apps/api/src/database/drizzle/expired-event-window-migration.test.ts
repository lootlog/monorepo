import { expect, it } from "bun:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readMigrationFiles } from "drizzle-orm/migrator";

it("closes long expired windows copied from timers and leaves recent and manually opened windows alone", async () => {
  const database = new PGlite({ extensions: { pg_trgm } });

  try {
    const migrations = readMigrationFiles({
      migrationsFolder: fileURLToPath(
        new URL("../../../drizzle/migrations", import.meta.url),
      ),
    });

    const cleanupIndex = migrations.findIndex((migration) =>
      migration.sql.some((statement) =>
        statement.includes("Expired before event windows were introduced"),
      ),
    );

    if (cleanupIndex < 0) throw new Error("Cleanup migration is missing");

    for (const migration of migrations.slice(0, cleanupIndex))
      await database.exec(migration.sql.join("\n"));

    await database.exec(`
      INSERT INTO "Guild" (id, name, "ownerId", "updatedAt") VALUES ('g', 'Guild', 'owner', now());
      INSERT INTO "Event" (id, "guildId", name, world, "updatedAt") VALUES ('e', 'g', 'Event', 'w', now());
      INSERT INTO "EventHeroNpc" (id, "eventId", "npcName") VALUES ('old', 'e', 'Old'), ('recent', 'e', 'Recent'), ('manual', 'e', 'Manual');
      INSERT INTO "EventMap" (id, "heroNpcId", "mapId", "mapName", "updatedAt")
      SELECT id, id, 1, id, now() FROM "EventHeroNpc";
      INSERT INTO "EventWindow" (id, "heroNpcId", "openedAt", "minSpawnTime", "maxSpawnTime", "actorMemberId") VALUES
        ('7c9e6679-7425-40de-944b-e07fc1f90ae7', 'old', '2026-01-01 08:00', '2026-01-01 09:00', '2026-01-01 10:00', 1),
        ('16fd2706-8baf-433b-82eb-8c7fada847da', 'recent', now() - interval '3 hours', now() - interval '2 hours', now() - interval '1 hour', 1),
        ('01a29c46-f9a8-72c9-b2f8-816dc3b038e6', 'manual', '2026-01-01 08:00', '2026-01-01 09:00', '2026-01-01 10:00', 1);
      INSERT INTO "EventMapCoverageGap" (id, "mapId", "heroNpcId", "gapType", "startedAt")
      SELECT id, id, id, 'UNASSIGNED', '2026-01-01 08:00' FROM "EventHeroNpc";
    `);

    await database.exec(migrations[cleanupIndex]!.sql.join("\n"));

    expect(
      (
        await database.query(
          `SELECT w."heroNpcId" AS hero, w.outcome, w."closedAt" IS NOT NULL AS closed, g."durationSeconds" AS gap
           FROM "EventWindow" w JOIN "EventMapCoverageGap" g ON g."heroNpcId" = w."heroNpcId" ORDER BY hero`,
        )
      ).rows,
    ).toEqual([
      { hero: "manual", outcome: null, closed: false, gap: null },
      { hero: "old", outcome: "CANCELLED", closed: true, gap: 7200 },
      { hero: "recent", outcome: null, closed: false, gap: null },
    ]);
  } finally {
    await database.close();
  }
});
