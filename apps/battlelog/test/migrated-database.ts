import { fileURLToPath } from "node:url";
import {
  loadMigratedPglite,
  migratedPgliteLayer,
} from "@lootlog/database/migrated-pglite";

const migratedDatabaseOptions = {
  migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)),
};

export const migratedDatabaseLayer = migratedPgliteLayer(
  migratedDatabaseOptions,
);

if (import.meta.main) {
  await loadMigratedPglite(migratedDatabaseOptions);
}
