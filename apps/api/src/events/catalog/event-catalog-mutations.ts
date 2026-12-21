import { auditEventRows, recordEventAction } from "#src/events/event-audit";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";

import {
  currentWindowPolicy,
  activateWindowScoring,
  snapshotOpenWindows,
} from "../kills/event-scoring-revision.js";
import {
  validCheckpoints,
  invalidTargets,
  eventTargetValues,
} from "./event-target-values.js";

import { makeEventCatalogLookups } from "#src/events/catalog/event-catalog-lookups";
import { makeEventLocationMutations } from "#src/events/catalog/event-location-mutations";
import { and, eq, isNull, inArray, sql } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type {
  ApiDatabase,
  ApiDatabaseValue,
} from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventMapCoverageGapTable,
  eventMapTable,
  eventMapAssignmentHistoryTable,
  eventMapToMemberTable,
  eventPresenceLogTable,
  eventWindowTable,
  eventRankingTable,
  eventTable,
} from "#src/database/drizzle/event.schema";

import type { RedisService } from "#src/redis/redis.service";
import {
  InvalidRequestError,
  ResourceConflictError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";

import type {
  CreateEventHeroRequest,
  CreateEventMapRequest,
  UpdateEventHeroRequest,
  UpdateEventSpotsRequest,
} from "#src/contracts/events/schemas";

type Transaction = Parameters<
  Parameters<ApiDatabaseValue["transaction"]>[0]
>[0];

const lockMembership = Effect.fnUntraced(function* (
  tx: Transaction,
  heroId: string,
) {
  const [current] = yield* tx
    .select({ id: eventHeroNpcTable.id })
    .from(eventHeroNpcTable)
    .where(
      and(
        eq(eventHeroNpcTable.id, heroId),
        isNull(eventHeroNpcTable.retiredAt),
      ),
    )
    .for("update");

  const [pending] = yield* tx
    .select({ id: eventWindowTable.id })
    .from(eventWindowTable)
    .where(
      and(
        eq(eventWindowTable.heroNpcId, heroId),
        isNull(eventWindowTable.closedAt),
      ),
    )
    .limit(1);

  return current ? { pending: Boolean(pending) } : null;
});

const isHeroNameTaken = (
  transaction: Transaction,
  eventId: string,
  npcName: string,
) =>
  Effect.gen(function* () {
    yield* transaction
      .select({ id: eventTable.id })
      .from(eventTable)
      .where(eq(eventTable.id, eventId))
      .for("no key update");

    const taken = yield* transaction
      .select({ id: eventRankingTable.id })
      .from(eventRankingTable)
      .where(
        and(
          eq(eventRankingTable.eventId, eventId),
          eq(eventRankingTable.heroNpcName, npcName),
        ),
      )
      .union(
        transaction
          .select({ id: eventHeroNpcTable.id })
          .from(eventHeroNpcTable)
          .where(
            and(
              eq(eventHeroNpcTable.eventId, eventId),
              eq(eventHeroNpcTable.npcName, npcName),
            ),
          ),
      )
      .limit(1);

    return taken.length > 0;
  });

const heroNameTakenError = () =>
  new ResourceConflictError({ code: "EVENT_HERO_NAME_TAKEN" });

export const makeEventCatalogMutations = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "invalidateScopes">,
) => {
  const { query, invalidate, findHero, findMap, heroMaps } =
    makeEventCatalogLookups(database, redis);

  const retire = Effect.fn("events.retire")(function* (
    heroId: string,
    mapId?: string,
  ) {
    const now = new Date(yield* Clock.currentTimeMillis);

    const done = yield* query(
      "events.catalog.retire",
      database.transaction((tx) =>
        Effect.gen(function* () {
          const state = yield* lockMembership(tx, heroId);

          if (!state || (!mapId && state.pending)) return false;

          const maps = yield* tx
            .select({ id: eventMapTable.id })
            .from(eventMapTable)
            .where(
              and(
                eq(eventMapTable.heroNpcId, heroId),
                isNull(eventMapTable.retiredAt),
                mapId ? eq(eventMapTable.id, mapId) : undefined,
              ),
            )
            .orderBy(eventMapTable.id)
            .for("update");

          const ids = maps.map((m) => m.id);

          if (ids.length) {
            yield* tx
              .delete(eventMapToMemberTable)
              .where(inArray(eventMapToMemberTable.A, ids));
            yield* tx
              .update(eventMapAssignmentHistoryTable)
              .set({ unassignedAt: now })
              .where(
                and(
                  inArray(eventMapAssignmentHistoryTable.mapId, ids),
                  isNull(eventMapAssignmentHistoryTable.unassignedAt),
                ),
              );
            yield* tx
              .update(eventPresenceLogTable)
              .set({ endedAt: now })
              .where(
                and(
                  inArray(eventPresenceLogTable.mapId, ids),
                  isNull(eventPresenceLogTable.endedAt),
                ),
              );
            yield* tx
              .update(eventMapCoverageGapTable)
              .set({
                endedAt: now,
                durationSeconds: sql`greatest(0,round(extract(epoch from (${now.toISOString()}::timestamp - ${eventMapCoverageGapTable.startedAt}))))`,
              })
              .where(
                and(
                  inArray(eventMapCoverageGapTable.mapId, ids),
                  isNull(eventMapCoverageGapTable.endedAt),
                ),
              );
          }

          if (mapId)
            yield* tx
              .update(eventMapTable)
              .set({ retiredAt: now })
              .where(eq(eventMapTable.id, mapId));
          else
            yield* tx
              .update(eventHeroNpcTable)
              .set({ retiredAt: now })
              .where(eq(eventHeroNpcTable.id, heroId));

          yield* recordEventAction(tx, { heroId });

          return true;
        }),
      ),
    );

    if (!done)
      return yield* new InvalidRequestError(
        "Resolve open windows before retiring the target",
      );
  });

  return {
    ...makeEventLocationMutations(database, redis),
    addHero: Effect.fn("addEventHero")(function* (
      guild: { id: string },
      eventId: string,
      data: CreateEventHeroRequest,
      canRestore: (hero: { npcLvl: number | null }) => boolean = () => false,
    ) {
      const invalid = invalidTargets([data]);

      if (invalid) return yield* invalid;
      const now = new Date(yield* Clock.currentTimeMillis);

      const eventRows = yield* query(
        "events.catalog.addHero.event",
        database
          .select()
          .from(eventTable)
          .where(
            and(eq(eventTable.id, eventId), eq(eventTable.guildId, guild.id)),
          )
          .limit(1),
      );

      const event = eventRows[0];

      if (!event) return yield* new ResourceNotFoundError("Event not found");
      const { maps, ...target } = data;

      const heroId = yield* query(
        "events.catalog.addHero.transaction",
        database.transaction((transaction) =>
          Effect.gen(function* () {
            const taken = yield* isHeroNameTaken(
              transaction,
              eventId,
              data.npcName,
            );

            const targets = yield* transaction
              .select({
                id: eventHeroNpcTable.id,
                npcId: eventHeroNpcTable.npcId,
                npcName: eventHeroNpcTable.npcName,
                retiredAt: eventHeroNpcTable.retiredAt,
                npcLvl: eventHeroNpcTable.npcLvl,
              })
              .from(eventHeroNpcTable)
              .where(eq(eventHeroNpcTable.eventId, eventId))
              .for("update");

            const previous = targets.find(
              (item) => item.npcName === data.npcName,
            );

            if (taken && (!previous?.retiredAt || !canRestore(previous)))
              return null;

            if (previous?.npcId && data.npcId && previous.npcId !== data.npcId)
              return null;

            if (
              invalidTargets([
                ...targets
                  .filter((item) => item.id !== previous?.id)
                  .map((item) => ({
                    npcName: item.npcName,
                    npcId: item.npcId ?? undefined,
                  })),
                data,
              ])
            )
              return null;
            const heroId = previous?.id ?? Bun.randomUUIDv7();

            if (previous) {
              yield* transaction
                .update(eventHeroNpcTable)
                .set({
                  ...eventTargetValues(target),
                  npcId: data.npcId ?? previous.npcId,
                  npcLvl: data.npcLvl ?? previous.npcLvl,
                  retiredAt: null,
                })
                .where(eq(eventHeroNpcTable.id, heroId));
            } else {
              yield* transaction.insert(eventHeroNpcTable).values({
                id: heroId,
                eventId,
                ...eventTargetValues(target, true),
                npcId: data.npcId ?? null,
              });
            }

            if (maps && maps.length > 0) {
              yield* transaction
                .insert(eventMapTable)
                .values(
                  maps.map((map) => ({
                    id: Bun.randomUUIDv7(),
                    heroNpcId: heroId,
                    mapId: map.mapId,
                    mapName: map.mapName,
                    updatedAt: now,
                  })),
                )
                .onConflictDoUpdate({
                  target: [eventMapTable.heroNpcId, eventMapTable.mapId],
                  set: { retiredAt: null, updatedAt: now },
                });
            }

            yield* recordEventAction(transaction, { heroId });

            return heroId;
          }),
        ),
      );

      if (!heroId) return yield* heroNameTakenError();

      const heroes = yield* query(
        "events.catalog.addHero.result",
        database
          .select()
          .from(eventHeroNpcTable)
          .where(eq(eventHeroNpcTable.id, heroId))
          .limit(1),
      );

      const hero = heroes[0];
      yield* invalidate(guild.id, eventId);

      return hero ? { ...hero, maps: yield* heroMaps([heroId]) } : null;
    }),

    updateHero: Effect.fn("updateEventHero")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      data: UpdateEventHeroRequest,
    ) {
      const { applyScoringToWindowId, ...definition } = data;
      const invalid = invalidTargets([definition]);

      if (invalid) return yield* invalid;
      const hero = yield* findHero(guild.id, eventId, heroId);

      if (!hero) {
        return yield* new ResourceNotFoundError("Hero not found");
      }

      const rows = yield* query(
        "events.catalog.updateHero",
        database.transaction((transaction) =>
          Effect.gen(function* () {
            const [event] = yield* transaction
              .select()
              .from(eventTable)
              .where(
                and(
                  eq(eventTable.id, eventId),
                  eq(eventTable.guildId, guild.id),
                ),
              )
              .for("no key update");

            const [target] = yield* transaction
              .select()
              .from(eventHeroNpcTable)
              .where(
                and(
                  eq(eventHeroNpcTable.id, heroId),
                  eq(eventHeroNpcTable.eventId, eventId),
                  isNull(eventHeroNpcTable.retiredAt),
                ),
              )
              .for("update");

            if (!event || !target) return { missing: true as const };
            const previousName = target.npcName;

            const current = applyScoringToWindowId
              ? yield* currentWindowPolicy(
                  transaction,
                  event,
                  target,
                  applyScoringToWindowId,
                )
              : undefined;

            if (current === null) return { stale: true as const };
            const renamed = data.npcName !== previousName;

            if (renamed) {
              if (yield* isHeroNameTaken(transaction, eventId, data.npcName))
                return { taken: true as const };

              yield* transaction
                .update(eventRankingTable)
                .set({ heroNpcName: data.npcName })
                .where(
                  and(
                    eq(eventRankingTable.eventId, eventId),
                    eq(eventRankingTable.heroNpcName, previousName),
                  ),
                );
            }

            yield* snapshotOpenWindows(
              transaction,
              eventId,
              heroId,
              current !== undefined,
            );

            const updated = yield* transaction
              .update(eventHeroNpcTable)
              .set({
                ...eventTargetValues(definition),
              })
              .where(eq(eventHeroNpcTable.id, heroId))
              .returning();

            if (current && updated[0])
              yield* activateWindowScoring(
                transaction,
                event,
                updated[0],
                current,
              );

            if (updated[0]) yield* recordEventAction(transaction, { heroId });

            return { updated };
          }),
        ),
      );

      if ("stale" in rows)
        return yield* new ResourceConflictError({
          code: "EVENT_WINDOW_CHANGED",
        });

      if ("missing" in rows)
        return yield* new ResourceNotFoundError("Hero not found");

      if ("taken" in rows) return yield* heroNameTakenError();

      yield* invalidate(guild.id, eventId);

      return rows.updated[0] ?? null;
    }),

    deleteHero: Effect.fn("deleteEventHero")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
    ) {
      const hero = yield* findHero(guild.id, eventId, heroId);

      if (!hero) return yield* new ResourceNotFoundError("Hero not found");
      yield* retire(heroId);
      yield* invalidate(guild.id, eventId);

      return { success: true };
    }),

    addMap: Effect.fn("addEventMap")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      data: CreateEventMapRequest,
    ) {
      if (!(yield* findHero(guild.id, eventId, heroId)))
        return yield* new ResourceNotFoundError("Hero not found");

      const duplicate = yield* query(
        "events.catalog.addMap.duplicate",
        database
          .select({ id: eventMapTable.id, retiredAt: eventMapTable.retiredAt })
          .from(eventMapTable)
          .where(
            and(
              eq(eventMapTable.heroNpcId, heroId),
              eq(eventMapTable.mapId, data.mapId),
            ),
          )
          .limit(1),
      );

      if (duplicate[0]?.retiredAt) {
        const map = duplicate[0];
        const retired = duplicate[0].retiredAt;

        const restored = yield* query(
          "events.catalog.restoreMap",
          database.transaction((tx) =>
            Effect.gen(function* () {
              const state = yield* lockMembership(tx, heroId);

              if (!state || state.pending) return null;

              const [row] = yield* tx
                .update(eventMapTable)
                .set({
                  retiredAt: null,
                  mapName: data.mapName,
                  updatedAt: new Date(yield* Clock.currentTimeMillis),
                })
                .where(
                  and(
                    eq(eventMapTable.id, map.id),
                    eq(eventMapTable.retiredAt, retired),
                  ),
                )
                .returning();

              if (row) yield* recordEventAction(tx, { heroId });

              return row;
            }),
          ),
        );

        if (!restored)
          return yield* new InvalidRequestError(
            "Resolve open windows before restoring the map",
          );
        yield* invalidate(guild.id, eventId);

        return { ...restored, assignedMembers: [] };
      }

      if (duplicate[0])
        return yield* new InvalidRequestError(
          "Map already exists for this hero",
        );
      const id = Bun.randomUUIDv7();

      const rows = yield* query(
        "events.catalog.addMap.transaction",
        database.transaction((transaction) =>
          Effect.gen(function* () {
            const inserted = yield* transaction
              .insert(eventMapTable)
              .values({
                id,
                heroNpcId: heroId,
                mapId: data.mapId,
                mapName: data.mapName,
                updatedAt: new Date(yield* Clock.currentTimeMillis),
              })
              .returning();

            yield* transaction.insert(eventMapCoverageGapTable).values({
              id: Bun.randomUUIDv7(),
              mapId: id,
              heroNpcId: heroId,
              gapType: "UNASSIGNED",
              startedAt: new Date(yield* Clock.currentTimeMillis),
            });

            yield* recordEventAction(transaction, { heroId });

            return inserted;
          }),
        ),
      );

      yield* invalidate(guild.id, eventId);

      const [map] = rows;

      if (!map) return yield* Effect.die("Event map was not returned");

      return { ...map, assignedMembers: [] };
    }),

    setSpots: Effect.fn("updateEventSpots")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      mapId: string,
      data: UpdateEventSpotsRequest,
    ) {
      const map = yield* findMap(guild.id, eventId, heroId, mapId);

      if (!map || map.retiredAt)
        return yield* new ResourceNotFoundError("Map not found");
      const points = data.spotOverrides?.map((point) => [...point]) ?? null;

      if (points?.length) {
        const [geometry] = yield* query(
          "events.map.geometry",
          database
            .select({ data: worldMapTable.data })
            .from(worldMapTable)
            .where(eq(worldMapTable.mapId, map.mapId)),
        );

        if (!validCheckpoints(points, geometry?.data))
          return yield* new InvalidRequestError(
            "Invalid or repeated checkpoint",
          );
      }

      const [row] = yield* query(
        "events.map.spots",
        auditEventRows(
          database,
          database
            .update(eventMapTable)
            .set({
              spotOverrides: points,
              updatedAt: new Date(yield* Clock.currentTimeMillis),
            })
            .where(
              and(
                eq(eventMapTable.id, map.id),
                eq(eventMapTable.heroNpcId, heroId),
                isNull(eventMapTable.retiredAt),
                data.expectedSpotOverrides === null
                  ? isNull(eventMapTable.spotOverrides)
                  : eq(
                      eventMapTable.spotOverrides,
                      data.expectedSpotOverrides.map((point) => [...point]),
                    ),
              ),
            )
            .returning({ id: eventMapTable.id }),
          heroId,
        ),
      );

      if (!row)
        return yield* new ResourceConflictError({
          code: "EVENT_SPOTS_CHANGED",
        });
      yield* invalidate(guild.id, eventId);
    }),
    deleteMap: Effect.fn("deleteEventMap")(function* (
      guild: { id: string },
      eventId: string,
      mapId: string,
      heroId: string,
    ) {
      if (!(yield* findMap(guild.id, eventId, heroId, mapId)))
        return yield* new ResourceNotFoundError("Map not found");
      yield* retire(heroId, mapId);
      yield* invalidate(guild.id, eventId);

      return { success: true };
    }),
  };
};

export type EventCatalogMutations = ReturnType<
  typeof makeEventCatalogMutations
>;
