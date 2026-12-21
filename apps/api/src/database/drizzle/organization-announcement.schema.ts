import { namedForeignKey, updatedAt } from "./table-columns.js";
import { ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH } from "@lootlog/schema/organization-announcement";
import { sql } from "drizzle-orm";
import { boolean, check, pgTable, text } from "drizzle-orm/pg-core";
import { guildTable } from "./organization.schema.js";

export const organizationAnnouncementTable = pgTable(
  "OrganizationAnnouncement",
  {
    guildId: text("guildId").notNull().primaryKey(),
    text: text("text").notNull(),
    enabled: boolean("enabled").notNull(),
    updatedByUserId: text("updatedByUserId").notNull(),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      "OrganizationAnnouncement_text_length_check",
      sql`char_length(${table.text}) BETWEEN 1 AND ${sql.raw(String(ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH))}`,
    ),
    namedForeignKey(
      "OrganizationAnnouncement_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
  ],
);
