import {
  foreignKey,
  timestamp,
  type AnyPgColumn,
  type UpdateDeleteAction,
} from "drizzle-orm/pg-core";

export const namedForeignKey = (
  name: string,
  column: AnyPgColumn,
  target: AnyPgColumn,
  onDelete: UpdateDeleteAction,
) =>
  foreignKey({ name, columns: [column], foreignColumns: [target] })
    .onDelete(onDelete)
    .onUpdate("cascade");

export const timestampMs = (name: string) =>
  timestamp(name, { mode: "date", precision: 3 });

export const timestampWithZone = (name: string) =>
  timestamp(name, { mode: "date", precision: 3, withTimezone: true });

export const createdAt = () => timestampMs("createdAt").defaultNow().notNull();

export const updatedAt = () => timestampMs("updatedAt").notNull();

export const auditTimestamps = () => ({
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
