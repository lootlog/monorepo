import { mkdir, rename } from "node:fs/promises";
import { PgliteClient } from "@effect/sql-pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { ManagedRuntime } from "effect";
import { fileURLToPath } from "node:url";

const imageDirectory = fileURLToPath(
  new URL("../node_modules/.cache/migrated-database/", import.meta.url),
);

const createMigratedDatabase = async (
  migrations: ReturnType<typeof readMigrationFiles>,
) => {
  const runtime = ManagedRuntime.make(
    PgliteClient.layer({ extensions: { pg_trgm } }),
  );

  try {
    const client = await runtime.runPromise(PgliteClient.PgliteClient);

    for (const migration of migrations) {
      await client.pglite.exec(migration.sql.join("\n"));
    }

    return await runtime.runPromise(client.dumpDataDir("none"));
  } finally {
    await runtime.dispose();
  }
};

export const loadMigratedDatabase = async () => {
  const migrations = readMigrationFiles({
    migrationsFolder: fileURLToPath(
      new URL("../drizzle/migrations", import.meta.url),
    ),
  });

  const imageName = new Bun.CryptoHasher("sha256")
    .update(import.meta.resolve("@electric-sql/pglite"))
    .update(await Bun.file(import.meta.path).text())
    .update(JSON.stringify(migrations))
    .digest("hex");

  const image = Bun.file(`${imageDirectory}${imageName}`);

  if (await image.exists()) return new Blob([await image.arrayBuffer()]);

  const created = await createMigratedDatabase(migrations);
  const pending = `${imageDirectory}${imageName}.${crypto.randomUUID()}`;
  await mkdir(imageDirectory, { recursive: true });
  await Bun.write(pending, created);
  await rename(pending, `${imageDirectory}${imageName}`);

  return created;
};

if (import.meta.main) {
  await loadMigratedDatabase();
}
