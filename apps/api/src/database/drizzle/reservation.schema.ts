import {
  namedForeignKey,
  timestampMs,
  auditTimestamps,
} from "./table-columns.js";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  serial,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { guildTable } from "./organization.schema.js";

export const reservationTable = pgTable(
  "Reservation",
  {
    id: serial("id").notNull().primaryKey(),
    guildId: text("guildId").notNull(),
    spotId: text("spotId").notNull(),
    spotName: text("spotName").notNull(),
    startsAt: timestampMs("startsAt").notNull(),
    endsAt: timestampMs("endsAt").notNull(),
    createdByUserId: text("createdByUserId").notNull(),
    authorDisplayName: text("authorDisplayName").notNull(),
    authorAvatarUrl: text("authorAvatarUrl"),
    reminderMinutesBefore: integer("reminderMinutesBefore"),
    comment: text("comment"),
    ...auditTimestamps(),
  },
  (table) => [
    index("Reservation_guildId_spotId_startsAt_endsAt_idx").on(
      table.guildId,
      table.spotId,
      table.startsAt,
      table.endsAt,
    ),
    index("Reservation_guildId_endsAt_idx").on(table.guildId, table.endsAt),
    namedForeignKey(
      "Reservation_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
    check(
      "Reservation_valid_time_range_check",
      sql`${table.endsAt} > ${table.startsAt}`,
    ),
    check(
      "Reservation_reminder_minutes_check",
      sql`${table.reminderMinutesBefore} IS NULL OR ${table.reminderMinutesBefore} IN (0, 5, 15, 30)`,
    ),
  ],
);

export const reservationShareTable = pgTable(
  "ReservationShare",
  {
    id: text("id").notNull().primaryKey(),
    firstGuildId: text("firstGuildId").notNull(),
    secondGuildId: text("secondGuildId").notNull(),
    createdByUserId: text("createdByUserId").notNull(),
    acceptedByUserId: text("acceptedByUserId").notNull(),
    revokedAt: timestampMs("revokedAt"),
    ...auditTimestamps(),
  },
  (table) => [
    uniqueIndex("ReservationShare_firstGuildId_secondGuildId_key").on(
      table.firstGuildId,
      table.secondGuildId,
    ),
    index("ReservationShare_firstGuildId_revokedAt_idx").on(
      table.firstGuildId,
      table.revokedAt,
    ),
    index("ReservationShare_secondGuildId_revokedAt_idx").on(
      table.secondGuildId,
      table.revokedAt,
    ),
    namedForeignKey(
      "ReservationShare_firstGuildId_fkey",
      table.firstGuildId,
      guildTable.id,
      "restrict",
    ),
    namedForeignKey(
      "ReservationShare_secondGuildId_fkey",
      table.secondGuildId,
      guildTable.id,
      "restrict",
    ),
    check(
      "ReservationShare_distinct_guilds_check",
      sql`${table.firstGuildId} < ${table.secondGuildId}`,
    ),
  ],
);

export const reservationShareInvitationTable = pgTable(
  "ReservationShareInvitation",
  {
    id: text("id").notNull().primaryKey(),
    sourceGuildId: text("sourceGuildId").notNull(),
    tokenHash: text("tokenHash").notNull(),
    createdByUserId: text("createdByUserId").notNull(),
    expiresAt: timestampMs("expiresAt").notNull(),
    acceptedAt: timestampMs("acceptedAt"),
    acceptedByUserId: text("acceptedByUserId"),
    targetGuildId: text("targetGuildId"),
    revokedAt: timestampMs("revokedAt"),
    ...auditTimestamps(),
  },
  (table) => [
    uniqueIndex("ReservationShareInvitation_tokenHash_key").on(table.tokenHash),
    index("ReservationShareInvitation_sourceGuildId_createdAt_idx").on(
      table.sourceGuildId,
      table.createdAt,
    ),
    index("ReservationShareInvitation_targetGuildId_idx").on(
      table.targetGuildId,
    ),
    namedForeignKey(
      "ReservationShareInvitation_sourceGuildId_fkey",
      table.sourceGuildId,
      guildTable.id,
      "restrict",
    ),
    namedForeignKey(
      "ReservationShareInvitation_targetGuildId_fkey",
      table.targetGuildId,
      guildTable.id,
      "restrict",
    ),
  ],
);

export const userPinnedReservationSpotTable = pgTable(
  "UserPinnedReservationSpot",
  {
    id: serial("id").notNull().primaryKey(),
    userId: text("userId").notNull(),
    guildId: text("guildId").notNull(),
    spotId: text("spotId").notNull(),
    pinnedAt: timestampMs("pinnedAt").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("UserPinnedReservationSpot_userId_guildId_spotId_key").on(
      table.userId,
      table.guildId,
      table.spotId,
    ),
    index("UserPinnedReservationSpot_userId_guildId_pinnedAt_idx").on(
      table.userId,
      table.guildId,
      table.pinnedAt.desc(),
    ),
    namedForeignKey(
      "UserPinnedReservationSpot_guildId_fkey",
      table.guildId,
      guildTable.id,
      "restrict",
    ),
  ],
);
