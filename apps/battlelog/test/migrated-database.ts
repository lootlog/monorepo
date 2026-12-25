import { fileURLToPath } from "node:url";
import { migratedPgliteLayer } from "@lootlog/database/migrated-pglite";

export const migratedDatabaseLayer = migratedPgliteLayer({
  migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)),
});
