import { auditEventRows, recordEventAction } from "#src/events/event-audit";
import { makeEventCatalogLookups } from "#src/events/catalog/event-catalog-lookups";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventMapLocationTable,
  eventMapTable,
} from "#src/database/drizzle/event.schema";
import type { RedisService } from "#src/redis/redis.service";
import {
  InvalidRequestError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import type {
  AssignEventMapLocationRequest,
  CreateEventLocationRequest,
  ReorderEventLocationsRequest,
  UpdateEventLocationRequest,
} from "#src/contracts/events/schemas";

export const makeEventLocationMutations = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "invalidateScopes">,
) => {
  const {
    query,
    invalidate,
    findHero,
    findMap,
    findLocation,
    hydrateMaps,
    heroMaps,
    heroMapLayouts,
  } = makeEventCatalogLookups(database, redis);

  return {
    getLocations: Effect.fn("getEventLocations")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
    ) {
      if (!(yield* findHero(guild.id, eventId, heroId)))
        return yield* new ResourceNotFoundError("Hero not found");

      const layoutOf = yield* heroMapLayouts([heroId]);

      return layoutOf(heroId).locations;
    }),

    createLocation: Effect.fn("createEventLocation")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      data: CreateEventLocationRequest,
    ) {
      if (!(yield* findHero(guild.id, eventId, heroId)))
        return yield* new ResourceNotFoundError("Hero not found");

      const duplicate = yield* query(
        "events.catalog.createLocation.duplicate",
        database
          .select({ id: eventMapLocationTable.id })
          .from(eventMapLocationTable)
          .where(
            and(
              eq(eventMapLocationTable.heroNpcId, heroId),
              eq(eventMapLocationTable.name, data.name),
            ),
          )
          .limit(1),
      );

      if (duplicate[0])
        return yield* new InvalidRequestError(
          "Location with this name already exists",
        );

      const maxRows = yield* query(
        "events.catalog.createLocation.order",
        database
          .select({
            order: sql<number>`coalesce(max(${eventMapLocationTable.order}), -1)`,
          })
          .from(eventMapLocationTable)
          .where(eq(eventMapLocationTable.heroNpcId, heroId)),
      );

      const rows = yield* query(
        "events.catalog.createLocation",
        auditEventRows(
          database,
          database
            .insert(eventMapLocationTable)
            .values({
              id: Bun.randomUUIDv7(),
              heroNpcId: heroId,
              name: data.name,
              order: (maxRows[0]?.order ?? -1) + 1,
              updatedAt: new Date(yield* Clock.currentTimeMillis),
            })
            .returning(),
          heroId,
        ),
      );

      yield* invalidate(guild.id, eventId);

      return rows[0] ? { ...rows[0], maps: [] } : null;
    }),

    updateLocation: Effect.fn("updateEventLocation")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      locationId: string,
      data: UpdateEventLocationRequest,
    ) {
      const location = yield* findLocation(
        guild.id,
        eventId,
        heroId,
        locationId,
      );

      if (!location)
        return yield* new ResourceNotFoundError("Location not found");

      if (data.name && data.name !== location.name) {
        const duplicate = yield* query(
          "events.catalog.updateLocation.duplicate",
          database
            .select({ id: eventMapLocationTable.id })
            .from(eventMapLocationTable)
            .where(
              and(
                eq(eventMapLocationTable.heroNpcId, heroId),
                eq(eventMapLocationTable.name, data.name),
                ne(eventMapLocationTable.id, locationId),
              ),
            )
            .limit(1),
        );

        if (duplicate[0])
          return yield* new InvalidRequestError(
            "Location with this name already exists",
          );
      }

      const rows = yield* query(
        "events.catalog.updateLocation",
        auditEventRows(
          database,
          database
            .update(eventMapLocationTable)
            .set({
              name: data.name ?? location.name,
              updatedAt: new Date(yield* Clock.currentTimeMillis),
            })
            .where(eq(eventMapLocationTable.id, locationId))
            .returning(),
          heroId,
        ),
      );

      yield* invalidate(guild.id, eventId);

      return rows[0]
        ? { ...rows[0], maps: yield* heroMaps([heroId], locationId) }
        : null;
    }),

    deleteLocation: Effect.fn("deleteEventLocation")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      locationId: string,
    ) {
      if (!(yield* findLocation(guild.id, eventId, heroId, locationId)))
        return yield* new ResourceNotFoundError("Location not found");
      yield* query(
        "events.catalog.deleteLocation",
        auditEventRows(
          database,
          database
            .delete(eventMapLocationTable)
            .where(eq(eventMapLocationTable.id, locationId))
            .returning({ id: eventMapLocationTable.id }),
          heroId,
        ),
      );
      yield* invalidate(guild.id, eventId);

      return { success: true };
    }),

    reorderLocations: Effect.fn("reorderEventLocations")(function* (
      guild: { id: string },
      eventId: string,
      heroId: string,
      data: ReorderEventLocationsRequest,
    ) {
      if (!(yield* findHero(guild.id, eventId, heroId)))
        return yield* new ResourceNotFoundError("Hero not found");

      const locations =
        data.locationIds.length === 0
          ? []
          : yield* query(
              "events.catalog.reorderLocations.find",
              database
                .select({ id: eventMapLocationTable.id })
                .from(eventMapLocationTable)
                .where(
                  and(
                    eq(eventMapLocationTable.heroNpcId, heroId),
                    inArray(eventMapLocationTable.id, data.locationIds),
                  ),
                ),
            );

      if (locations.length !== data.locationIds.length)
        return yield* new InvalidRequestError(
          "Some locations not found or do not belong to this hero",
        );
      yield* query(
        "events.catalog.reorderLocations",
        database.transaction((transaction) =>
          Effect.forEach(
            data.locationIds,
            (id, order) =>
              transaction
                .update(eventMapLocationTable)
                .set({ order, updatedAt: new Date() })
                .where(eq(eventMapLocationTable.id, id)),
            { discard: true },
          ).pipe(Effect.tap(() => recordEventAction(transaction, { heroId }))),
        ),
      );
      yield* invalidate(guild.id, eventId);

      return { success: true };
    }),

    assignMapToLocation: Effect.fn("assignMapToEventLocation")(function* (
      guild: { id: string },
      eventId: string,
      mapId: string,
      heroId: string,
      data: AssignEventMapLocationRequest,
    ) {
      if (!(yield* findMap(guild.id, eventId, heroId, mapId)))
        return yield* new ResourceNotFoundError("Map not found");
      const locationId = data.locationId ?? null;

      const location = locationId
        ? yield* findLocation(guild.id, eventId, heroId, locationId)
        : null;

      if (locationId && !location)
        return yield* new ResourceNotFoundError("Location not found");

      const rows = yield* query(
        "events.catalog.assignMapToLocation",
        auditEventRows(
          database,
          database
            .update(eventMapTable)
            .set({
              locationId,
              updatedAt: new Date(yield* Clock.currentTimeMillis),
            })
            .where(eq(eventMapTable.id, mapId))
            .returning(),
          heroId,
        ),
      );

      const hydrated = yield* hydrateMaps(rows);
      yield* invalidate(guild.id, eventId);

      return hydrated[0] ? { ...hydrated[0], location } : null;
    }),
  };
};
