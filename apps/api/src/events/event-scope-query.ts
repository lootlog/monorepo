import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { and, eq, gt, isNull, lte, or } from "drizzle-orm";
import {
  eventHeroNpcTable,
  eventMapTable,
  eventTable,
} from "#src/database/drizzle/event.schema";

export const eventHeroScope = (
  guildId: string,
  eventId: string,
  heroId: string,
) =>
  and(
    isNull(eventHeroNpcTable.retiredAt),
    eq(eventHeroNpcTable.id, heroId),
    eq(eventHeroNpcTable.eventId, eventId),
    eq(eventTable.guildId, guildId),
  );

export const eventMapScope = (
  guildId: string,
  eventId: string,
  mapId: string,
) =>
  and(
    isNull(eventHeroNpcTable.retiredAt),
    isNull(eventMapTable.retiredAt),
    eq(eventMapTable.id, mapId),
    eq(eventTable.id, eventId),
    eq(eventTable.guildId, guildId),
  );

export const queryEventHero = (
  database: ApiDatabaseValue,
  guildId: string,
  eventId: string,
  heroId: string,
) =>
  database
    .select({ hero: eventHeroNpcTable, event: eventTable })
    .from(eventHeroNpcTable)
    .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
    .where(eventHeroScope(guildId, eventId, heroId))
    .limit(1);

export const activeEventCondition = (referenceTime: Date) =>
  and(
    eq(eventTable.status, "PUBLISHED"),
    or(isNull(eventTable.startsAt), lte(eventTable.startsAt, referenceTime)),
    or(isNull(eventTable.endsAt), gt(eventTable.endsAt, referenceTime)),
  );

export const activeEventHeroCondition = (
  guildId: string,
  world: string,
  referenceTime: Date,
) =>
  and(
    eq(eventTable.guildId, guildId),
    eq(eventTable.world, world),
    isNull(eventHeroNpcTable.retiredAt),
    activeEventCondition(referenceTime),
  );
