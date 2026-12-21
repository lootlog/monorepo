import { namedForeignKey, timestampMs, createdAt } from "./table-columns.js";
import { index, jsonb, pgTable, serial, text } from "drizzle-orm/pg-core";
import type { EventHeroKillJobData } from "#src/events/kills/check-event-hero-kill-params";
import { guildTable } from "./organization.schema.js";

export const eventHeroCheckOutboxTable = pgTable(
  "EventHeroCheckOutbox",
  {
    id: serial("id").primaryKey(),
    guildId: text("guildId").notNull(),
    jobId: text("jobId").notNull(),
    payload: jsonb("payload").$type<EventHeroKillJobData>().notNull(),
    lastAttemptAt: timestampMs("lastAttemptAt"),
    createdAt: createdAt(),
  },
  (table) => [
    namedForeignKey(
      "EventHeroCheckOutbox_guildId_fkey",
      table.guildId,
      guildTable.id,
      "cascade",
    ),
    index("EventHeroCheckOutbox_lastAttemptAt_id_idx").on(
      table.lastAttemptAt.asc().nullsFirst(),
      table.id.asc(),
    ),
  ],
);
