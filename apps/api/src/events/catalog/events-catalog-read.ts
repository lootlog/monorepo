import { withEventCardStats } from "./event-card-stats.js";
import {
  memberTable,
  type roleTable,
} from "#src/database/drizzle/organization.schema";
import {
  activeTargetWindow,
  windowRevision,
  activeTargetPolicy,
} from "../kills/event-scoring-revision.js";
import { adapterOperation } from "@lootlog/instrumentation/operation";
import { activeEventCondition } from "#src/events/event-scope-query";
import { makeEventMapRead } from "./event-map-read.js";
import {
  AccessRequirement,
  getEffectiveCapabilities,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { Clock, Effect, type Schema } from "effect";
import { eventReadCacheEntry } from "#src/events/catalog/event-read-cache.service";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventActionTable,
  eventHeroNpcTable,
  eventScoringRevisionTable,
  eventWindowTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { makeTypeJsonCodec, type RedisService } from "#src/redis/redis.service";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { filterHeroesByLevel } from "@lootlog/domain/event-hero-visibility";
import {
  attachComputedEventActive,
  compareEventsByActivityAndStart,
} from "#src/events/monitoring/event-activity";
import {
  EventMapsResponse,
  EventOverviewResponse,
  EventsListResponse,
} from "#src/events/catalog/event-response.schema";

const CACHE_TTL_SECONDS = 10;

type Role = typeof roleTable.$inferSelect;

export const makeEventsCatalogRead = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "getOrSetJson">,
) => {
  const query = adapterOperation("events.catalog.drizzle");

  const cached = <S extends Schema.ConstraintDecoder<unknown>>(
    entry: ReturnType<typeof eventReadCacheEntry>,
    schema: S,
    load: Effect.Effect<S["Type"], unknown>,
  ) => {
    const codec = makeTypeJsonCodec(schema);

    return redis.getOrSetJson({
      ...entry,
      codec,
      ttlSeconds: CACHE_TTL_SECONDS,
      factory: load,
      onError: (error) =>
        Effect.logWarning("Event read cache unavailable", error),
    });
  };

  const findHeroes = (
    eventIds: string[],
    includeRetired = false,
    heroId?: string,
  ) =>
    eventIds.length === 0
      ? Effect.succeed([])
      : query(
          "events.catalog.findHeroes",
          database
            .select({
              hero: eventHeroNpcTable,
              revision: eventScoringRevisionTable.config,
            })
            .from(eventHeroNpcTable)
            .leftJoin(eventWindowTable, activeTargetWindow)
            .leftJoin(eventScoringRevisionTable, windowRevision)
            .where(
              and(
                inArray(eventHeroNpcTable.eventId, eventIds),
                heroId ? eq(eventHeroNpcTable.id, heroId) : undefined,
                includeRetired
                  ? undefined
                  : isNull(eventHeroNpcTable.retiredAt),
              ),
            ),
        ).pipe(
          Effect.map((rows) =>
            rows.map(({ hero, revision }) => ({
              ...hero,
              ...activeTargetPolicy(revision),
            })),
          ),
        );

  const { heroMaps, heroMapLayouts } = makeEventMapRead(database, query);

  const scopedEvent = (guildId: string, eventId: string) =>
    query(
      "events.catalog.scopedEvent",
      database
        .select()
        .from(eventTable)
        .where(and(eq(eventTable.id, eventId), eq(eventTable.guildId, guildId)))
        .limit(1),
    ).pipe(Effect.map(([event]) => event ?? null));

  const filterEvent = <
    T extends { heroNpcs: ReadonlyArray<{ npcLvl: number | null }> },
  >(
    event: T,
    roles: Role[],
    accessPolicy: AccessPolicy,
  ): T => ({
    ...event,
    heroNpcs: filterHeroesByLevel(
      [...event.heroNpcs],
      roles,
      getEffectiveCapabilities(accessPolicy),
    ),
  });

  const getOverview = (
    guildId: string,
    eventId: string,
    includeRetired: boolean,
  ) =>
    cached(
      eventReadCacheEntry(guildId, eventId, "overview", { includeRetired }),
      EventOverviewResponse,
      Effect.gen(function* () {
        const event = yield* scopedEvent(guildId, eventId);

        if (!event) {
          return yield* new ResourceNotFoundError("Event not found");
        }

        const heroNpcs = yield* findHeroes([eventId], includeRetired);

        return attachComputedEventActive(
          { ...event, heroNpcs },
          new Date(yield* Clock.currentTimeMillis),
        );
      }),
    );

  const hydrateMutation = (eventId: string) =>
    Effect.gen(function* () {
      const rows = yield* query(
        "events.catalog.mutationEvent",
        database
          .select()
          .from(eventTable)
          .where(eq(eventTable.id, eventId))
          .limit(1),
      );

      const event = rows[0];

      if (!event) {
        return yield* new ResourceNotFoundError("Event not found");
      }

      const heroes = yield* findHeroes([eventId]);

      const maps = Map.groupBy(
        yield* heroMaps(heroes.map(({ id }) => id)),
        ({ heroNpcId }) => heroNpcId,
      );

      const heroNpcs = heroes.map((hero) => ({
        ...hero,
        maps: maps.get(hero.id) ?? [],
      }));

      return {
        ...event,
        heroNpcs,
      };
    });

  return {
    listEventAudit: Effect.fn("events.audit.list")(function* (
      guildId: string,
      eventId: string,
      roles: Role[],
      policy: AccessPolicy,
    ) {
      const heroes = yield* query(
        "events.audit.targets",
        database
          .select({ npcLvl: eventHeroNpcTable.npcLvl })
          .from(eventHeroNpcTable)
          .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
          .where(
            and(eq(eventTable.guildId, guildId), eq(eventTable.id, eventId)),
          ),
      );

      if (
        filterHeroesByLevel(heroes, roles, getEffectiveCapabilities(policy))
          .length !== heroes.length
      )
        return [];

      const rows = yield* query(
        "events.audit.list",
        database
          .select({
            id: eventActionTable.id,
            action: eventActionTable.action,
            at: eventActionTable.at,
            actor: memberTable.name,
            heroName: eventHeroNpcTable.npcName,
          })
          .from(eventActionTable)
          .leftJoin(
            memberTable,
            and(
              eq(memberTable.guildId, guildId),
              eq(memberTable.id, eventActionTable.actorId),
            ),
          )
          .leftJoin(
            eventHeroNpcTable,
            and(
              eq(eventHeroNpcTable.id, eventActionTable.heroId),
              eq(eventHeroNpcTable.eventId, eventId),
            ),
          )
          .where(
            and(
              eq(eventActionTable.guildId, guildId),
              eq(eventActionTable.eventId, eventId),
            ),
          )
          .orderBy(desc(eventActionTable.id))
          .limit(100),
      );

      return rows.map((row) => ({ ...row, at: row.at.toISOString() }));
    }),
    getStatus: (guildId: string, eventId: string) =>
      query(
        "events.status",
        database
          .select({ status: eventTable.status })
          .from(eventTable)
          .where(
            and(eq(eventTable.id, eventId), eq(eventTable.guildId, guildId)),
          )
          .limit(1),
      ).pipe(Effect.map(([event]) => event?.status)),
    hydrateMutation,
    getEvents: (
      guild: { id: string },
      accessPolicy: AccessPolicy,
      world?: string,
      activeOnly = true,
      roles: Role[] = [],
      statsFor?: number,
    ) =>
      cached(
        eventReadCacheEntry(guild.id, "guild", "list", { activeOnly, world }),
        EventsListResponse,
        Effect.gen(function* () {
          const referenceTime = new Date(yield* Clock.currentTimeMillis);

          const events = yield* query(
            "events.catalog.list",
            database
              .select()
              .from(eventTable)
              .where(
                and(
                  eq(eventTable.guildId, guild.id),
                  world ? eq(eventTable.world, world) : undefined,
                  activeOnly ? activeEventCondition(referenceTime) : undefined,
                ),
              )
              .orderBy(desc(eventTable.createdAt)),
          );

          const heroesByEvent = Map.groupBy(
            yield* findHeroes(events.map(({ id }) => id)),
            (hero) => hero.eventId,
          );

          return events
            .map((event) =>
              attachComputedEventActive(
                {
                  ...event,
                  heroNpcs: heroesByEvent.get(event.id) ?? [],
                },
                referenceTime,
              ),
            )
            .sort(compareEventsByActivityAndStart);
        }),
      ).pipe(
        Effect.map((events) =>
          events
            .filter(
              (event) =>
                event.status !== "DRAFT" ||
                accessPolicy.allowsAny(AccessRequirement.MANAGE_EVENTS),
            )
            .map((event) => filterEvent(event, roles, accessPolicy)),
        ),
        Effect.flatMap((events) =>
          withEventCardStats(database, events, statsFor),
        ),
      ),

    getEvent: (
      guild: { id: string },
      eventId: string,
      roles: Role[],
      accessPolicy: AccessPolicy,
      includeRetired = false,
    ) =>
      getOverview(guild.id, eventId, includeRetired).pipe(
        Effect.map((event) => filterEvent(event, roles, accessPolicy)),
      ),

    getEventMaps: (
      guild: { id: string },
      eventId: string,
      roles: Role[],
      accessPolicy: AccessPolicy,
      heroId?: string,
    ) =>
      cached(
        eventReadCacheEntry(
          guild.id,
          eventId,
          "maps",
          heroId ? { heroId } : undefined,
        ),
        EventMapsResponse,
        Effect.gen(function* () {
          const event = yield* scopedEvent(guild.id, eventId);

          if (!event) {
            return yield* new ResourceNotFoundError("Event not found");
          }

          const heroes = yield* findHeroes([eventId], false, heroId);

          const layoutOf = yield* heroMapLayouts(heroes.map(({ id }) => id));

          return {
            id: event.id,
            heroNpcs: heroes.map((hero) => ({ ...hero, ...layoutOf(hero.id) })),
          };
        }),
      ).pipe(Effect.map((event) => filterEvent(event, roles, accessPolicy))),
  };
};

export type EventsCatalogRead = ReturnType<typeof makeEventsCatalogRead>;
