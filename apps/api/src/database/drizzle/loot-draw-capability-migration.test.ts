import { expect, it } from "bun:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { Capability } from "@lootlog/schema/permissions";

const RETIRED_MEMBERS_READ = "LOOTLOG_MEMBERS_READ";

const ROLES = {
  members: [Capability.LOOTLOG_ACCESS, RETIRED_MEMBERS_READ],
  archivists: [Capability.LOOTLOG_LOOTS_READ, Capability.LOOTLOG_LOOTS_ARCHIVE],
  empty: [],
} as const;

it("drops the retired members capability from roles and lets roles hold loot draws", async () => {
  const database = new PGlite({ extensions: { pg_trgm } });

  try {
    const migrations = readMigrationFiles({
      migrationsFolder: fileURLToPath(
        new URL("../../../drizzle/migrations", import.meta.url),
      ),
    });

    const retirementIndex = migrations.findIndex((migration) =>
      migration.sql.some((statement) =>
        statement.includes(
          `array_remove("permissions", '${RETIRED_MEMBERS_READ}')`,
        ),
      ),
    );

    if (retirementIndex < 0)
      throw new Error("Capability retirement is missing");

    for (const migration of migrations.slice(0, retirementIndex))
      await database.exec(migration.sql.join("\n"));

    await database.exec(
      `INSERT INTO "Guild" (id, name, "ownerId", "updatedAt") VALUES ('guild', 'Guild', 'owner', now())`,
    );

    for (const [id, permissions] of Object.entries(ROLES)) {
      await database.query(
        `INSERT INTO "Role" (id, "guildId", name, permissions, "updatedAt")
         VALUES ($1, 'guild', $1, $2::"Permission"[], now())`,
        [id, `{${permissions.join(",")}}`],
      );
    }

    for (const migration of migrations.slice(retirementIndex))
      await database.exec(migration.sql.join("\n"));

    await database.query(
      `UPDATE "Role" SET permissions = array_append(permissions, $1::"Permission") WHERE id = 'archivists'`,
      [Capability.LOOTLOG_LOOTS_DRAW],
    );

    const roles = Object.fromEntries(
      (
        await database.query<{ id: string; permissions: string[] }>(
          `SELECT id, permissions::text[] AS permissions FROM "Role"`,
        )
      ).rows.map((row) => [row.id, row.permissions]),
    );

    expect(roles).toEqual({
      members: [Capability.LOOTLOG_ACCESS],
      archivists: [
        Capability.LOOTLOG_LOOTS_READ,
        Capability.LOOTLOG_LOOTS_ARCHIVE,
        Capability.LOOTLOG_LOOTS_DRAW,
      ],
      empty: [],
    });
  } finally {
    await database.close();
  }
});
