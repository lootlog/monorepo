import { timestampMs, createdAt } from "./table-columns.js";
import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
} from "drizzle-orm/pg-core";
import { lootTable } from "./loot.schema.js";

export const lootPublicationOutboxTable = pgTable(
  "LootPublicationOutbox",
  {
    id: serial("id").primaryKey(),
    lootId: integer("lootId")
      .notNull()
      .references(() => lootTable.id, { onDelete: "cascade" }),
    organizationIds: text("organizationIds").array().notNull(),
    payload: jsonb("payload").$type<unknown>().notNull(),
    lastAttemptAt: timestampMs("lastAttemptAt"),
    createdAt: createdAt(),
  },
  (table) => [
    index("LootPublicationOutbox_lootId_idx").on(table.lootId),
    index("LootPublicationOutbox_lastAttemptAt_id_idx").on(
      table.lastAttemptAt.asc().nullsFirst(),
      table.id.asc(),
    ),
  ],
);
