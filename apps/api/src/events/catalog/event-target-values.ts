import { eventSpotId } from "@lootlog/domain/event-route";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import { inArray } from "drizzle-orm";
import { InvalidRequestError } from "@lootlog/protocol/http/errors";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventMapTable,
  eventMapLocationTable,
} from "#src/database/drizzle/event.schema";
import { Effect } from "effect";
import { normalizeEventScoringRules } from "@lootlog/domain/scoring-normalization";
import type {
  UpdateEventHeroRequest,
  CreateEventHeroRequest,
  CreateEventRequest,
} from "#src/contracts/events/schemas";

export function invalidTargets(
  targets: readonly CreateEventHeroRequest[] = [],
) {
  const names = new Set<string>();
  const ids = new Set<number>();

  for (const target of targets) {
    const name = target.npcName.trim().toLocaleLowerCase("pl");

    if (!name || names.has(name))
      return new InvalidRequestError("heroNpcs must not repeat a hero name");
    names.add(name);

    if (target.npcId !== undefined) {
      if (
        !Number.isSafeInteger(target.npcId) ||
        target.npcId <= 0 ||
        ids.has(target.npcId)
      )
        return new InvalidRequestError(
          "A target must have a unique positive NPC ID",
        );
      ids.add(target.npcId);
    }

    if (
      target.maps &&
      new Set(target.maps.map((map) => map.mapId)).size !== target.maps.length
    )
      return new InvalidRequestError("A hero must not repeat a map");

    if (
      (target.minCharacterLevel ?? 0) > (target.maxCharacterLevel ?? Infinity)
    )
      return new InvalidRequestError("Minimum character level exceeds maximum");
  }

  return undefined;
}

export const eventTargetValues = (
  { scoringRules, ...target }: UpdateEventHeroRequest,
  create = false,
) => ({
  ...target,
  ...(create &&
    target.firstSpawnPoints === undefined && { firstSpawnPoints: 1 }),
  ...(scoringRules !== undefined && {
    scoringRules:
      scoringRules === null ? null : normalizeEventScoringRules(scoringRules),
  }),
});

export function validCheckpoints(
  points: readonly (readonly number[])[],
  geometry?: { width: number; height: number },
) {
  const seen = new Set<number>();

  for (const [x, y] of points) {
    if (
      x === undefined ||
      y === undefined ||
      x >= (geometry?.width ?? 1024) ||
      y >= (geometry?.height ?? 1024) ||
      seen.has(eventSpotId(x, y))
    )
      return false;
    seen.add(eventSpotId(x, y));
  }

  return true;
}

export const insertTargets = Effect.fnUntraced(function* (
  transaction: Parameters<
    Parameters<typeof ApiDatabase.Service.transaction>[0]
  >[0],
  eventId: string,
  definitions: NonNullable<CreateEventRequest["heroNpcs"]>,
  updatedAt: Date,
) {
  const corrected = definitions.flatMap((t) =>
    t.maps.filter((m) => m.spotOverrides?.length),
  );

  if (corrected.length) {
    const geometry = yield* transaction
      .select({ data: worldMapTable.data })
      .from(worldMapTable)
      .where(
        inArray(
          worldMapTable.mapId,
          corrected.map((m) => m.mapId),
        ),
      );

    const byId = new Map(geometry.map(({ data }) => [data.mapId, data]));

    if (
      corrected.some(
        (m) => !validCheckpoints(m.spotOverrides ?? [], byId.get(m.mapId)),
      )
    )
      return yield* new InvalidRequestError("Invalid or repeated checkpoint");
  }

  const targets = definitions.map(({ maps, locations = [], ...target }) => ({
    locations,
    id: Bun.randomUUIDv7(),
    maps,
    target,
  }));

  const rows = targets.length
    ? yield* transaction
        .insert(eventHeroNpcTable)
        .values(
          targets.map(({ id, target }) => ({
            id,
            eventId,
            ...eventTargetValues(target, true),
          })),
        )
        .returning()
    : [];

  const groups: (typeof eventMapLocationTable.$inferInsert)[] = [];
  const mapValues: (typeof eventMapTable.$inferInsert)[] = [];

  for (const { id, locations, maps } of targets) {
    const ids = new Map<string, string>();

    for (const { name, order } of locations) {
      if (ids.has(name))
        return yield* new InvalidRequestError("Duplicate location");
      const locationId = Bun.randomUUIDv7();
      ids.set(name, locationId);
      groups.push({ id: locationId, heroNpcId: id, name, order, updatedAt });
    }

    for (const { mapName, mapId, locationName, spotOverrides } of maps) {
      if (locationName !== undefined && !ids.has(locationName))
        return yield* new InvalidRequestError("Unknown map location");
      mapValues.push({
        id: Bun.randomUUIDv7(),
        heroNpcId: id,
        mapName,
        mapId,
        updatedAt,
        locationId:
          locationName === undefined ? null : (ids.get(locationName) ?? null),
        spotOverrides: spotOverrides?.map((point) => [...point]) ?? null,
      });
    }
  }

  if (groups.length)
    yield* transaction.insert(eventMapLocationTable).values(groups);

  const maps = mapValues.length
    ? yield* transaction.insert(eventMapTable).values(mapValues).returning()
    : [];

  const byHero = Map.groupBy(maps, (map) => map.heroNpcId);

  const heroes = rows.map((hero) => ({
    ...hero,
    maps: (byHero.get(hero.id) ?? []).map((map) => ({
      ...map,
      assignedMembers: [],
    })),
  }));

  return heroes;
});
