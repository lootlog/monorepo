import { timestampMs, createdAt } from "./table-columns.js";
import { pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";

export const globalChatMuteTable = pgTable(
  "GlobalChatMute",
  {
    id: text("id").primaryKey(),
    userId: text("userId").notNull(),
    displayName: text("displayName").notNull(),
    mutedUntil: timestampMs("mutedUntil"),
    mutedByUserId: text("mutedByUserId").notNull(),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex("GlobalChatMute_userId_key").on(table.userId)],
);
