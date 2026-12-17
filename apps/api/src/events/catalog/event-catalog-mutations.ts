import { isObjectRecord } from "@lootlog/schema/records";
import { activeEventCondition } from "#src/events/event-scope-query";
import { makeEventCatalogLookups } from "#src/events/catalog/event-catalog-lookups";
import { makeEventLocationMutations } from "#src/events/catalog/event-location-mutations";
import { and, desc, eq, sql } from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import type {
  ApiDatabase,
  ApiDatabaseValue,
} from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventMapCoverageGapTable,
  eventMapTable,
  eventRankingTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { timerTable } from "#src/database/drizzle/timer.schema";
import type { RedisService } from "#src/redis/redis.service";
import {
  InvalidRequestError,
  ResourceConflictError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import { TIMER_TYPES } from "@lootlog/domain/npc-identity";
import type {
  CreateEventHeroRequest,
  CreateEventMapRequest,
  UpdateEventHeroRequest,
} from "#src/contracts/events/schemas";

type Transaction = Parameters<
  Parameters<ApiDatabaseValue["transaction"]>[0]
>[0];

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
  redis: Pick<RedisService, "invalidateScopes" | "deleteByPattern">,
) => {
  const { query, invalidate, findHero, findMap, heroMaps } =
    makeEventCatalogLookups(database, redis);

  return {
    ...makeEventLocationMutations(database, redis),
    addHero: Effect.fn("EventsAssignmentController_addHero")(function* (
      guild: { id: string },
      eventId: string,
      data: CreateEventHeroRequest,
    ) {
      const now = new Date(yield* Clock.currentTimeMillis);

      const eventRows = yield* query(
        "events.catalog.addHero.event",
        database
          .select()
          .from(eventTable)
          .where(
            and(
              eq(eventTable.id, eventId),
              eq(eventTable.guildId, guild.id),
              activeEventCondition(now),
            ),
          )
          .limit(1),
      );

      const event = eventRows[0];

      if (!event) return yield* new ResourceNotFoundError("Event not found");
      let npcId = data.npcId;
      let npcIcon: string | undefined;

      if (!npcId) {
        const timerRows = yield* query(
          "events.catalog.addHero.timerNpc",
          database
            .select({ npc: timerTable.npc })
            .from(timerTable)
            .where(
              and(
                eq(timerTable.guildId, guild.id),
                eq(timerTable.world, event.world),
                sql`${timerTable.npc}->>'name' ILIKE ${data.npcName}`,
                sql`coalesce(${timerTable.npc}->>'margonemType', '0') != ${String(TIMER_TYPES.CUSTOM_MANUAL)}`,
              ),
            )
            .orderBy(desc(timerTable.updatedAt))
            .limit(1),
        );

        const npc = timerRows[0]?.npc;

        if (isObjectRecord(npc)) {
          npcId = Schema.is(Schema.Finite)(npc.id) ? npc.id : undefined;
          npcIcon = Schema.is(Schema.String)(npc.icon) ? npc.icon : undefined;
        }
      }

      const heroId = Bun.randomUUIDv7();

      const added = yield* query(
        "events.catalog.addHero.transaction",
        database.transaction((transaction) =>
          Effect.gen(function* () {
            if (yield* isHeroNameTaken(transaction, eventId, data.npcName))
              return false;

            yield* transaction.insert(eventHeroNpcTable).values({
              id: heroId,
              eventId,
              npcId: npcId ?? null,
              npcName: data.npcName,
              npcIcon: npcIcon ?? null,
            });

            if (data.maps && data.maps.length > 0) {
              yield* transaction.insert(eventMapTable).values(
                data.maps.map((map) => ({
                  id: Bun.randomUUIDv7(),
                  heroNpcId: heroId,
                  mapId: map.mapId,
                  mapName: map.mapName,
                  updatedAt: now,
                })),
              );
            }

            return true;
          }),
        ),
      );

      if (!added) return yield* heroNameTakenError();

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

    updateHero: Effect.fn("EventsAssignmentController_updateHero")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      data: UpdateEventHeroRequest,
    ) {
      const hero = yield* findHero(guild.id, eventId, heroId);

      if (!hero) {
        return yield* new ResourceNotFoundError("Hero not found");
      }

      const rows = yield* query(
        "events.catalog.updateHero",
        database.transaction((transaction) =>
          Effect.gen(function* () {
            const locked = yield* transaction
              .select({ npcName: eventHeroNpcTable.npcName })
              .from(eventHeroNpcTable)
              .where(eq(eventHeroNpcTable.id, heroId))
              .for("update");

            const previousName = locked[0]?.npcName;

            if (previousName === undefined) return { missing: true as const };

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

            const updated = yield* transaction
              .update(eventHeroNpcTable)
              .set({
                npcName: data.npcName,
                ...(data.npcId !== undefined && { npcId: data.npcId }),
              })
              .where(eq(eventHeroNpcTable.id, heroId))
              .returning();

            return { updated };
          }),
        ),
      );

      if ("missing" in rows)
        return yield* new ResourceNotFoundError("Hero not found");

      if ("taken" in rows) return yield* heroNameTakenError();

      yield* invalidate(guild.id, eventId);

      return rows.updated[0] ?? null;
    }),

    deleteHero: Effect.fn("EventsAssignmentController_deleteHero")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
    ) {
      const hero = yield* findHero(guild.id, eventId, heroId);

      if (!hero) return yield* new ResourceNotFoundError("Hero not found");
      yield* query(
        "events.catalog.deleteHero",
        database.transaction((transaction) =>
          Effect.gen(function* () {
            yield* transaction
              .delete(eventHeroNpcTable)
              .where(eq(eventHeroNpcTable.id, heroId));
            yield* transaction
              .delete(eventRankingTable)
              .where(
                and(
                  eq(eventRankingTable.eventId, eventId),
                  eq(eventRankingTable.heroNpcName, hero.npcName),
                ),
              );
          }),
        ),
      );
      yield* invalidate(guild.id, eventId);

      return { success: true };
    }),

    addMap: Effect.fn("EventsAssignmentController_addMap")(function* (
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
          .select({ id: eventMapTable.id })
          .from(eventMapTable)
          .where(
            and(
              eq(eventMapTable.heroNpcId, heroId),
              eq(eventMapTable.mapId, data.mapId),
            ),
          )
          .limit(1),
      );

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

            return inserted;
          }),
        ),
      );

      yield* invalidate(guild.id, eventId);

      const [map] = rows;

      if (!map) return yield* Effect.die("Event map was not returned");

      return { ...map, assignedMembers: [] };
    }),

    deleteMap: Effect.fn("EventsAssignmentController_deleteMap")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      mapId: string,
    ) {
      if (!(yield* findMap(guild.id, eventId, heroId, mapId)))
        return yield* new ResourceNotFoundError("Map not found");
      yield* query(
        "events.catalog.deleteMap",
        database.delete(eventMapTable).where(eq(eventMapTable.id, mapId)),
      );
      yield* invalidate(guild.id, eventId);

      return { success: true };
    }),
  };
};

export type EventCatalogMutations = ReturnType<
  typeof makeEventCatalogMutations
>;
