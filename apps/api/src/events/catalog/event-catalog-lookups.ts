import { adapterOperation } from "@lootlog/instrumentation/operation";
import { eventHeroScope } from "#src/events/event-scope-query";
import { invalidateEventCache } from "#src/events/catalog/event-cache-invalidation";
import { makeEventMapRead } from "#src/events/catalog/event-map-read";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventMapLocationTable,
  eventMapTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import type { RedisService } from "#src/redis/redis.service";

export const makeEventCatalogLookups = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "invalidateScopes" | "deleteByPattern">,
) => {
  const query = adapterOperation("events.catalog.drizzle");

  const invalidate = (guildId: string, eventId: string) =>
    invalidateEventCache(
      redis,
      guildId,
      eventId,
      "Failed to invalidate event read cache",
    );

  const findHero = (guildId: string, eventId: string, heroId: string) =>
    query(
      "events.catalog.findHero",
      database
        .select({ hero: eventHeroNpcTable })
        .from(eventHeroNpcTable)
        .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
        .where(eventHeroScope(guildId, eventId, heroId))
        .limit(1),
    ).pipe(Effect.map((rows) => rows[0]?.hero ?? null));

  const findMap = (
    guildId: string,
    eventId: string,
    heroId: string,
    mapId: string,
  ) =>
    query(
      "events.catalog.findMap",
      database
        .select({ map: eventMapTable })
        .from(eventMapTable)
        .innerJoin(
          eventHeroNpcTable,
          eq(eventHeroNpcTable.id, eventMapTable.heroNpcId),
        )
        .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
        .where(
          and(
            eq(eventMapTable.id, mapId),
            eq(eventHeroNpcTable.id, heroId),
            eq(eventTable.id, eventId),
            eq(eventTable.guildId, guildId),
          ),
        )
        .limit(1),
    ).pipe(Effect.map((rows) => rows[0]?.map ?? null));

  const findLocation = (
    guildId: string,
    eventId: string,
    heroId: string,
    locationId: string,
  ) =>
    query(
      "events.catalog.findLocation",
      database
        .select({ location: eventMapLocationTable })
        .from(eventMapLocationTable)
        .innerJoin(
          eventHeroNpcTable,
          eq(eventHeroNpcTable.id, eventMapLocationTable.heroNpcId),
        )
        .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
        .where(
          and(
            eq(eventMapLocationTable.id, locationId),
            eq(eventHeroNpcTable.id, heroId),
            eq(eventTable.id, eventId),
            eq(eventTable.guildId, guildId),
          ),
        )
        .limit(1),
    ).pipe(Effect.map((rows) => rows[0]?.location ?? null));

  const { hydrateMaps, heroMaps, heroMapLayouts } = makeEventMapRead(
    database,
    query,
  );

  return {
    query,
    invalidate,
    findHero,
    findMap,
    findLocation,
    hydrateMaps,
    heroMaps,
    heroMapLayouts,
  } as const;
};
