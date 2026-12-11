import { ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH } from "@lootlog/schema/organization-announcement";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { guildTable } from "./organization.schema.js";

export const organizationAnnouncementTable = pgTable(
  "OrganizationAnnouncement",
  {
    guildId: text("guildId").notNull().primaryKey(),
    text: text("text").notNull(),
    enabled: boolean("enabled").notNull(),
    updatedByUserId: text("updatedByUserId").notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date", precision: 3 }).notNull(),
  },
  (table) => [
    check(
      "OrganizationAnnouncement_text_length_check",
      sql`char_length(${table["text"]}) BETWEEN 1 AND ${sql.raw(String(ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH))}`,
    ),
    foreignKey({
      columns: [table["guildId"]],
      foreignColumns: [guildTable["id"]],
      name: "OrganizationAnnouncement_guildId_fkey",
    })
      .onDelete("restrict")
      .onUpdate("cascade"),
  ],
);
