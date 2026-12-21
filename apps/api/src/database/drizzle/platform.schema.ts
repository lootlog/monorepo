import { timestampWithZone } from "./table-columns.js";
import { boolean, pgTable, text } from "drizzle-orm/pg-core";

export const platformFeatureTable = pgTable("PlatformFeature", {
  feature: text("feature").notNull().primaryKey(),
  enabled: boolean("enabled").notNull(),
  updatedByUserId: text("updatedByUserId").notNull(),
  updatedByName: text("updatedByName").notNull(),
  updatedAt: timestampWithZone("updatedAt").notNull(),
});
