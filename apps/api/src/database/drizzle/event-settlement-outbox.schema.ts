import { index, jsonb, pgTable, serial, text } from "drizzle-orm/pg-core";
import type { SettlementMessage } from "#src/events/kills/event-settlement-outbox";
import { guildTable } from "./organization.schema.js";
import { createdAt, namedForeignKey, timestampMs } from "./table-columns.js";

export const eventSettlementOutboxTable = pgTable(
  "EventSettlementOutbox",
  {
    id: serial("id").primaryKey(),
    guildId: text("guildId").notNull(),
    payload: jsonb("payload").$type<SettlementMessage>().notNull(),
    lastAttemptAt: timestampMs("lastAttemptAt"),
    createdAt: createdAt(),
  },
  (table) => [
    namedForeignKey(
      "EventSettlementOutbox_guildId_fkey",
      table.guildId,
      guildTable.id,
      "cascade",
    ),
    index("EventSettlementOutbox_lastAttemptAt_id_idx").on(
      table.lastAttemptAt.asc().nullsFirst(),
      table.id.asc(),
    ),
  ],
);
