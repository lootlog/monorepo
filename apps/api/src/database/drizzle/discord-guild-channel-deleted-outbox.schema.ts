import { namedForeignKey, timestampMs, createdAt } from "./table-columns.js";
import type { DiscordGuildSyncState } from "@lootlog/schema/discord";
import { index, jsonb, pgTable, serial, text } from "drizzle-orm/pg-core";
import { guildTable } from "./organization.schema.js";

export const discordGuildChannelDeletedOutboxTable = pgTable(
  "DiscordGuildChannelDeletedOutbox",
  {
    id: serial("id").primaryKey(),
    guildId: text("guildId").notNull(),
    channelId: text("channelId").notNull(),
    syncState: jsonb("syncState").$type<DiscordGuildSyncState>().notNull(),
    lastAttemptAt: timestampMs("lastAttemptAt"),
    createdAt: createdAt(),
  },
  (table) => [
    namedForeignKey(
      "DiscordGuildChannelDeletedOutbox_guildId_fkey",
      table.guildId,
      guildTable.id,
      "cascade",
    ),
    index("DiscordGuildChannelDeletedOutbox_lastAttemptAt_id_idx").on(
      table.lastAttemptAt.asc().nullsFirst(),
      table.id.asc(),
    ),
  ],
);
