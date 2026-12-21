import { namedForeignKey, createdAt } from "./table-columns.js";
import { jsonb, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import { guildTable } from "./organization.schema.js";

export const mapTemplateTable = pgTable(
  "MapTemplate",
  {
    id: text("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    name: text("name").notNull(),
    maps: jsonb("maps").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("MapTemplate_guildId_name_key").on(table.guildId, table.name),
    namedForeignKey(
      "MapTemplate_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
  ],
);
