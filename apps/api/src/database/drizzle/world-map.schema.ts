import { pgTable, integer, jsonb } from "drizzle-orm/pg-core";
import type { WorldMapObservation } from "#src/contracts/maps/schemas";

export const worldMapTable = pgTable("WorldMap", {
  mapId: integer("mapId").primaryKey(),
  data: jsonb("data").$type<WorldMapObservation>().notNull(),
});
