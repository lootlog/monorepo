import { pick } from "es-toolkit";
import { selectAccessibleGuilds } from "#src/members/member-access-query";
import { Capability } from "@lootlog/schema/permissions";
import { and, eq, getColumns, inArray, type SQL } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { guildTable } from "#src/database/drizzle/organization.schema";
import { reservationTable } from "#src/database/drizzle/reservation.schema";

export type Reservation = typeof reservationTable.$inferSelect;

const guildFields = [
  "id",
  "name",
  "icon",
  "vanityUrl",
  "reservationMaxDurationMinutes",
  "reservationMinDurationMinutes",
  "reservationTimeGranularityMinutes",
  "reservationMaxAdvanceDays",
  "reservationActiveLimitPerSpot",
] as const;

export const reservationGuildColumns = pick(guildTable, guildFields);

export const reservationColumns = <
  T extends Record<(typeof guildFields)[number], unknown>,
>(
  guild: T,
) => ({
  ...getColumns(reservationTable),
  guild: pick(guild, guildFields),
});

const guildIdsGranting = (
  database: typeof ApiDatabase.Service,
  discordId: string,
  permission: Capability,
) =>
  selectAccessibleGuilds(database, discordId, [permission]).pipe(
    Effect.map((rows) => rows.map(({ guild }) => guild.id)),
  );

export const writableReservationGuildIds = (
  database: typeof ApiDatabase.Service,
  discordId: string,
) =>
  Effect.map(
    Effect.all(
      [
        guildIdsGranting(
          database,
          discordId,
          Capability.LOOTLOG_RESERVATIONS_READ,
        ),
        guildIdsGranting(
          database,
          discordId,
          Capability.LOOTLOG_RESERVATIONS_WRITE,
        ),
      ],
      { concurrency: 2 },
    ),
    ([readable, writable]) => {
      const writableIds = new Set(writable);

      return readable.filter((guildId) => writableIds.has(guildId));
    },
  );

const findReservationWithGuild = (
  database: typeof ApiDatabase.Service,
  conditions: readonly [SQL, ...ReadonlyArray<SQL | undefined>],
) =>
  database
    .select(reservationColumns(guildTable))
    .from(reservationTable)
    .innerJoin(guildTable, eq(guildTable.id, reservationTable.guildId))
    .where(and(...conditions))
    .limit(1)
    .pipe(Effect.map((rows) => rows[0] ?? null));

export const findOwnedReservation = (
  database: typeof ApiDatabase.Service,
  options: {
    readonly reservationId: number;
    readonly guildIds: string[];
    readonly userId: string;
  },
) =>
  options.guildIds.length === 0
    ? Effect.succeed(null)
    : findReservationWithGuild(database, [
        eq(reservationTable.id, options.reservationId),
        inArray(reservationTable.guildId, options.guildIds),
        eq(reservationTable.createdByUserId, options.userId),
      ]);
