import {
  foreignKey,
  index,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { SettlementMessage } from "#src/events/kills/event-settlement-outbox";
import { guildTable } from "./organization.schema.js";

export const eventSettlementOutboxTable = pgTable(
  "EventSettlementOutbox",
  {
    id: serial("id").primaryKey(),
    guildId: text("guildId").notNull(),
    payload: jsonb("payload").$type<SettlementMessage>().notNull(),
    lastAttemptAt: timestamp("lastAttemptAt", { precision: 3 }),
    createdAt: timestamp("createdAt", { precision: 3 }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.guildId],
      foreignColumns: [guildTable.id],
      name: "EventSettlementOutbox_guildId_fkey",
    })
      .onDelete("cascade")
      .onUpdate("cascade"),
    index("EventSettlementOutbox_lastAttemptAt_id_idx").on(
      table.lastAttemptAt.asc().nullsFirst(),
      table.id.asc(),
    ),
  ],
);
