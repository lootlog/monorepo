import { namedForeignKey, timestampMs, updatedAt } from "./table-columns.js";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
} from "drizzle-orm/pg-core";
import { guildTable } from "./organization.schema.js";

export const planEnum = pgEnum("Plan", ["premium"]);

export const organizationEntitlementTable = pgTable(
  "OrganizationEntitlement",
  {
    guildId: text("guildId").notNull().primaryKey(),
    plan: planEnum("plan"),
    planValidUntil: timestampMs("planValidUntil"),
    notificationRuleLimit: integer("notificationRuleLimit"),
    documentLimit: integer("documentLimit"),
    updatedByUserId: text("updatedByUserId"),
    updatedAt: updatedAt(),
  },
  (table) => [
    namedForeignKey(
      "OrganizationEntitlement_guildId_fkey",
      table.guildId,
      guildTable.id,
      "cascade",
    ),
  ],
);

export const userEntitlementTable = pgTable(
  "UserEntitlement",
  {
    userId: text("userId").notNull().primaryKey(),
    plan: planEnum("plan"),
    planValidUntil: timestampMs("planValidUntil"),
    planExpiryAnnouncedAt: timestampMs("planExpiryAnnouncedAt"),
    notificationRuleLimit: integer("notificationRuleLimit"),
    watchedItemLimit: integer("watchedItemLimit"),
    customThemeLimit: integer("customThemeLimit"),
    apiKeyLimit: integer("apiKeyLimit"),
    equipmentSetLimit: integer("equipmentSetLimit"),
    characterAuras: boolean("characterAuras"),
    updatedByUserId: text("updatedByUserId"),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("UserEntitlement_planValidUntil_idx").on(table.planValidUntil),
  ],
);
