import {
  namedForeignKey,
  timestampMs,
  auditTimestamps,
} from "./table-columns.js";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
} from "drizzle-orm/pg-core";
import { guildTable } from "./organization.schema.js";

export const guildDocumentHistoryActionEnum = pgEnum(
  "GuildDocumentHistoryAction",
  ["SAVE", "DELETE", "RESTORE"],
);

export const guildDocumentTable = pgTable(
  "GuildDocument",
  {
    id: text("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    title: text("title").notNull(),
    content: jsonb("content").notNull(),
    version: integer("version").default(1).notNull(),
    createdByDiscordId: text("createdByDiscordId").notNull(),
    updatedByDiscordId: text("updatedByDiscordId").notNull(),
    deletedAt: timestampMs("deletedAt"),
    deletedByDiscordId: text("deletedByDiscordId"),
    ...auditTimestamps(),
  },
  (table) => [
    index("GuildDocument_guildId_deletedAt_idx").on(
      table.guildId,
      table.deletedAt.desc(),
    ),
    namedForeignKey(
      "GuildDocument_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
  ],
);

export const guildDocumentHistoryTable = pgTable(
  "GuildDocumentHistory",
  {
    id: text("id").notNull().primaryKey(),
    documentId: text("documentId").notNull(),
    guildId: text("guildId").notNull(),
    version: integer("version").notNull(),
    title: text("title").notNull(),
    content: jsonb("content").notNull(),
    action: guildDocumentHistoryActionEnum("action").default("SAVE").notNull(),
    actorDiscordId: text("actorDiscordId").notNull(),
    editedAt: timestampMs("editedAt").defaultNow().notNull(),
  },
  (table) => [
    index("GuildDocumentHistory_documentId_version_idx").on(
      table.documentId,
      table.version,
    ),
    index("GuildDocumentHistory_guildId_editedAt_idx").on(
      table.guildId,
      table.editedAt.desc(),
    ),
    namedForeignKey(
      "GuildDocumentHistory_documentId_fkey",
      table.documentId,
      guildDocumentTable.id,
      "cascade",
    ),
    namedForeignKey(
      "GuildDocumentHistory_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
  ],
);
