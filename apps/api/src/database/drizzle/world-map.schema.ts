import { sql, type SQLWrapper } from "drizzle-orm";
import { pgTable, integer, jsonb, index } from "drizzle-orm/pg-core";
import type { WorldMapObservation } from "#src/contracts/maps/schemas";

export const worldMapSpawnNames = (data: SQLWrapper) =>
  sql`jsonb_path_query_array(${data}, '$.spawns[*].name')`;

export const worldMapTable = pgTable(
  "WorldMap",
  {
    mapId: integer("mapId").primaryKey(),
    data: jsonb("data").$type<WorldMapObservation>().notNull(),
    previousData: jsonb("previousData").$type<WorldMapObservation>(),
  },
  (table) => [
    index("WorldMap_spawns_idx").using(
      "gin",
      sql`(${worldMapSpawnNames(table.data)}) jsonb_path_ops`,
    ),
  ],
);
