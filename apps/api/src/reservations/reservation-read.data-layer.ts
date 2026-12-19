import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { visibleReservationGuildIds } from "./reservation-visibility-query.js";
import { apiKeyOrganizationFilter } from "#src/runtime/auth/organization-scope";
import { and, asc, eq, gt, inArray, lt } from "drizzle-orm";
import { Clock, Effect, Layer } from "effect";
import { ApiDatabase } from "#src/database/drizzle/database";
import { guildTable } from "#src/database/drizzle/organization.schema";
import {
  reservationTable,
  userPinnedReservationSpotTable,
} from "#src/database/drizzle/reservation.schema";
import { presentReservation } from "./reservation-presentation.js";
import { parseReservationWindow } from "./reservation-policy.js";
import { reservationColumns } from "./reservation-ownership-query.js";
import { reservationViewer } from "./reservation-viewer.js";
import { workspaceOperation } from "#src/guilds/organization-workspace-access";
import { ReservationReadData } from "./reservations-data.js";
import type { ReservationCatalogAdapter } from "./reservation-catalog.adapter.js";

export const makeReservationReadDataLayer = (
  catalog: ReservationCatalogAdapter,
) =>
  Layer.effect(
    ReservationReadData,
    Effect.map(ApiDatabase, (database) => {
      const findReservations = (
        guildIds: ReadonlyArray<string>,
        condition: Exclude<ReturnType<typeof and>, undefined>,
      ) =>
        Effect.gen(function* () {
          const keyScope = yield* apiKeyOrganizationFilter(
            reservationTable.guildId,
          );

          return yield* database
            .select(reservationColumns(guildTable))
            .from(reservationTable)
            .innerJoin(guildTable, eq(guildTable.id, reservationTable.guildId))
            .where(
              and(
                keyScope,
                inArray(reservationTable.guildId, [...guildIds]),
                condition,
              ),
            )
            .orderBy(asc(reservationTable.startsAt), asc(reservationTable.id));
        });

      return ReservationReadData.of({
        listSpots: (context) =>
          workspaceOperation(
            Effect.gen(function* () {
              const now = new Date(yield* Clock.currentTimeMillis);

              const [spots, guildIds, pinnedSpots] = yield* Effect.all(
                [
                  catalog.getSpots,
                  visibleReservationGuildIds(database, context.guildId),
                  database
                    .select({ spotId: userPinnedReservationSpotTable.spotId })
                    .from(userPinnedReservationSpotTable)
                    .where(
                      and(
                        eq(
                          userPinnedReservationSpotTable.userId,
                          context.userId,
                        ),
                        eq(
                          userPinnedReservationSpotTable.guildId,
                          context.guildId,
                        ),
                      ),
                    ),
                ],
                { concurrency: "unbounded" },
              );

              const reservations = yield* findReservations(
                guildIds,
                gt(reservationTable.endsAt, now),
              );

              const pinnedIds = new Set(
                pinnedSpots.map(({ spotId }) => spotId),
              );

              const viewer = reservationViewer(context);

              const bySpot = Map.groupBy(reservations, (row) => row.spotId);

              return spots.map((spot) => {
                const atSpot = bySpot.get(spot.id) ?? [];

                const local = atSpot.filter(
                  (reservation) => reservation.guildId === context.guildId,
                );

                const current =
                  local.find((reservation) => reservation.startsAt <= now) ??
                  null;

                const next =
                  local.find((reservation) => reservation.startsAt > now) ??
                  null;

                return {
                  ...spot,
                  isPinned: pinnedIds.has(spot.id),
                  isAvailableNow: current === null,
                  availableUntil:
                    current === null ? (next?.startsAt ?? null) : null,
                  activeReservationCount: local.length,
                  hasPartnerReservations: local.length !== atSpot.length,
                  currentReservation: current
                    ? presentReservation(current, viewer)
                    : null,
                  nextReservation: next
                    ? presentReservation(next, viewer)
                    : null,
                };
              });
            }).pipe(
              withAdapterSpan(
                "listReservationSpots.persistence",
                "ApiDatabase",
              ),
            ),
          ),
        listWindow: (context, spotId, fromValue, toValue) =>
          workspaceOperation(
            Effect.gen(function* () {
              const [, guildIds] = yield* Effect.all(
                [
                  catalog.getSpot(spotId),
                  visibleReservationGuildIds(database, context.guildId),
                ],
                { concurrency: "unbounded" },
              );

              const { from, to } = yield* parseReservationWindow(
                fromValue,
                toValue,
              );

              const windowCondition = and(
                eq(reservationTable.spotId, spotId),
                lt(reservationTable.startsAt, to),
                gt(reservationTable.endsAt, from),
              );

              if (!windowCondition) {
                return yield* Effect.die(
                  "Reservation window condition is empty",
                );
              }

              const reservations = yield* findReservations(
                guildIds,
                windowCondition,
              );

              const viewer = reservationViewer(context);

              return {
                items: reservations.map((reservation) =>
                  presentReservation(reservation, viewer),
                ),
                window: { from, to },
              };
            }).pipe(
              withAdapterSpan(
                "listSpotReservations.persistence",
                "ApiDatabase",
              ),
            ),
          ),
        pinSpot: (userId, guildId, spotId) =>
          workspaceOperation(
            Effect.gen(function* () {
              yield* catalog.getSpot(spotId);
              yield* database
                .insert(userPinnedReservationSpotTable)
                .values({ userId, guildId, spotId })
                .onConflictDoNothing({
                  target: [
                    userPinnedReservationSpotTable.userId,
                    userPinnedReservationSpotTable.guildId,
                    userPinnedReservationSpotTable.spotId,
                  ],
                });
            }),
          ),
        unpinSpot: (userId, guildId, spotId) =>
          workspaceOperation(
            database
              .delete(userPinnedReservationSpotTable)
              .where(
                and(
                  eq(userPinnedReservationSpotTable.userId, userId),
                  eq(userPinnedReservationSpotTable.guildId, guildId),
                  eq(userPinnedReservationSpotTable.spotId, spotId),
                ),
              )
              .pipe(Effect.asVoid),
          ),
      });
    }),
  );
