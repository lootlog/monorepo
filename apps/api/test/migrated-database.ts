import { fileURLToPath } from "node:url";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { loadMigratedPglite } from "@lootlog/database/migrated-pglite";

export const migratedDatabaseOptions = {
  migrationsFolder: fileURLToPath(
    new URL("../drizzle/migrations", import.meta.url),
  ),
  extensions: { pg_trgm },
};

if (import.meta.main) {
  await loadMigratedPglite(migratedDatabaseOptions);
}
