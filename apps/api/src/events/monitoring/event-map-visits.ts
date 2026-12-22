import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import { adapterOperation } from "@lootlog/instrumentation/operation";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventMapTable,
  eventPresenceLogTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { eventReadCacheEntry } from "#src/events/catalog/event-read-cache.service";
import type { EventAccess } from "#src/events/event-access";
import { makeTypeJsonCodec, type RedisService } from "#src/redis/redis.service";

const VISIT_HISTORY_MS = 24 * 60 * 60 * 1000;

const StoredMapVisits = Schema.Array(
  Schema.Struct({
    mapId: Schema.String,
    npcLvl: Schema.NullOr(Schema.Finite),
    memberId: Schema.Finite,
    memberName: Schema.String,
    at: Schema.String,
  }),
);

export const makeEventMapVisits = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "getOrSetJson">,
  isHeroVisible: EventAccess["isHeroVisible"],
) => {
  const query = adapterOperation("events.visits.drizzle");

  const load = Effect.fnUntraced(function* (guildId: string, eventId: string) {
    const now = new Date(yield* Clock.currentTimeMillis);

    const rows = yield* query(
      "events.visits.latest",
      database
        .selectDistinctOn([eventPresenceLogTable.mapId], {
          mapId: eventPresenceLogTable.mapId,
          npcLvl: eventHeroNpcTable.npcLvl,
          memberId: memberTable.id,
          memberName: memberTable.name,
          endedAt: eventPresenceLogTable.endedAt,
        })
        .from(eventPresenceLogTable)
        .innerJoin(
          eventMapTable,
          eq(eventMapTable.id, eventPresenceLogTable.mapId),
        )
        .innerJoin(
          eventHeroNpcTable,
          eq(eventHeroNpcTable.id, eventMapTable.heroNpcId),
        )
        .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
        .innerJoin(
          memberTable,
          eq(memberTable.id, eventPresenceLogTable.memberId),
        )
        .where(
          and(
            eq(eventTable.id, eventId),
            eq(eventTable.guildId, guildId),
            isNull(eventMapTable.retiredAt),
            isNull(eventHeroNpcTable.retiredAt),
            eq(eventPresenceLogTable.isAfk, false),
            or(
              eq(eventHeroNpcTable.guardMode, "ASSIGNED"),
              eq(eventPresenceLogTable.eligible, true),
            ),
            or(
              isNull(eventPresenceLogTable.endedAt),
              gt(
                eventPresenceLogTable.endedAt,
                new Date(now.getTime() - VISIT_HISTORY_MS),
              ),
            ),
          ),
        )
        .orderBy(
          eventPresenceLogTable.mapId,
          desc(eventPresenceLogTable.endedAt),
          desc(eventPresenceLogTable.startedAt),
        ),
    );

    return rows.map(({ endedAt, ...visit }) => ({
      ...visit,
      at: (endedAt ?? now).toISOString(),
    }));
  });

  return {
    list: (
      viewer: {
        guild: { id: string };
        roles: Parameters<EventAccess["isHeroVisible"]>[1];
        accessPolicy: Parameters<EventAccess["isHeroVisible"]>[2];
      },
      eventId: string,
    ) =>
      redis
        .getOrSetJson({
          ...eventReadCacheEntry(viewer.guild.id, eventId, "map-visits", {}),
          codec: makeTypeJsonCodec(StoredMapVisits),
          ttlSeconds: 10,
          factory: load(viewer.guild.id, eventId),
          onError: (error) =>
            Effect.logWarning("Event map visit cache unavailable", error),
        })
        .pipe(
          Effect.map((visits) =>
            visits.flatMap(({ npcLvl, ...visit }) =>
              isHeroVisible({ npcLvl }, viewer.roles, viewer.accessPolicy)
                ? [visit]
                : [],
            ),
          ),
          Effect.withSpan("EventsMonitoring.listMapVisits"),
        ),
  };
};

export type EventMapVisits = ReturnType<typeof makeEventMapVisits>;
