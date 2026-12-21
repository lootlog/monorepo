import { auditTimestamps } from "./table-columns.js";
import { index, pgTable, text } from "drizzle-orm/pg-core";

export const userEquipmentSetTable = pgTable(
  "UserEquipmentSet",
  {
    id: text("id").notNull().primaryKey(),
    userId: text("userId").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    code: text("code").notNull(),
    ...auditTimestamps(),
  },
  (table) => [
    index("UserEquipmentSet_userId_createdAt_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);
