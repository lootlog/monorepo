import { boolean, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const platformFeatureTable = pgTable("PlatformFeature", {
  feature: text("feature").notNull().primaryKey(),
  enabled: boolean("enabled").notNull(),
  updatedByUserId: text("updatedByUserId").notNull(),
  updatedByName: text("updatedByName").notNull(),
  updatedAt: timestamp("updatedAt", {
    mode: "date",
    precision: 3,
    withTimezone: true,
  }).notNull(),
});
