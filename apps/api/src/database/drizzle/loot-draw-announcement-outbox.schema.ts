import { namedForeignKey, timestampMs, createdAt } from "./table-columns.js";
import { index, integer, pgTable, serial, text } from "drizzle-orm/pg-core";
import { guildTable } from "./organization.schema.js";

export const lootDrawAnnouncementOutboxTable = pgTable(
  "LootDrawAnnouncementOutbox",
  {
    id: serial("id").primaryKey(),
    guildId: text("guildId").notNull(),
    lootId: integer("lootId").notNull(),
    drawId: integer("drawId").notNull(),
    outcome: text("outcome", { enum: ["DRAWN", "VOIDED"] }).notNull(),
    lastAttemptAt: timestampMs("lastAttemptAt"),
    createdAt: createdAt(),
  },
  (table) => [
    namedForeignKey(
      "LootDrawAnnouncementOutbox_guildId_fkey",
      table.guildId,
      guildTable.id,
      "cascade",
    ),
    index("LootDrawAnnouncementOutbox_lastAttemptAt_id_idx").on(
      table.lastAttemptAt.asc().nullsFirst(),
      table.id.asc(),
    ),
  ],
);
