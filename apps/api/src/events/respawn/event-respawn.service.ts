import { Clock, Effect } from "effect";
import { HeroRespawnConfigResponse } from "#src/events/monitoring/event-monitoring-response.schema";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { getEventHeroNpcId } from "@lootlog/domain/npc-identity";
import type { EventReadCache } from "#src/events/catalog/event-read-cache.service";
import type { EventRespawnStore } from "#src/events/respawn/event-respawn.repository";
import type { EventTimersPort } from "#src/events/respawn/event-timers.port";

export const makeEventRespawn = (
  repository: EventRespawnStore,
  eventReadCache: EventReadCache,
  timers: EventTimersPort,
) => {
  const load = Effect.fn("events.respawn.config.load")(function* (
    guildId: string,
    eventId: string,
    heroId: string,
  ) {
    const hero = yield* repository.findHero(guildId, eventId, heroId);

    if (!hero) {
      return yield* new ResourceNotFoundError("Hero not found");
    }

    const now = new Date(yield* Clock.currentTimeMillis);

    const local = yield* repository.findWindow(heroId);

    const timer = local
      ? local.closedAt || local.outcome
        ? null
        : local
      : yield* timers.getEventRespawnTimer({
          guildId,
          world: hero.event.world,
          startsAt: hero.event.startsAt,
          npcId: getEventHeroNpcId(hero),
          npcName: hero.npcName,
        });

    if (!timer) {
      return {
        hasTimer: false,
        windowStatus: "NONE" as const,
        minSpawnTime: null,
        maxSpawnTime: null,
        overdueMs: null,
      };
    }

    const minSpawnTime = new Date(timer.minSpawnTime);
    const maxSpawnTime = new Date(timer.maxSpawnTime);

    if (now < minSpawnTime) {
      return {
        hasTimer: false,
        windowStatus: "WAITING" as const,
        minSpawnTime: timer.minSpawnTime,
        maxSpawnTime: timer.maxSpawnTime,
        overdueMs: null,
      };
    }

    if (now < maxSpawnTime) {
      return {
        hasTimer: true,
        windowStatus: "OPEN" as const,
        minSpawnTime: timer.minSpawnTime,
        maxSpawnTime: timer.maxSpawnTime,
        overdueMs: null,
      };
    }

    return {
      hasTimer: true,
      windowStatus: "OVERDUE" as const,
      minSpawnTime: timer.minSpawnTime,
      maxSpawnTime: timer.maxSpawnTime,
      overdueMs: Math.max(0, now.getTime() - maxSpawnTime.getTime()),
    };
  });

  return {
    getHeroRespawnConfig(guildId: string, eventId: string, heroId: string) {
      const cacheKey = eventReadCache.getEventEntry(
        guildId,
        eventId,
        "hero-respawn-config",
        { heroId },
      );

      return eventReadCache
        .getOrSet(cacheKey, HeroRespawnConfigResponse, () =>
          load(guildId, eventId, heroId),
        )
        .pipe(Effect.withSpan("events.respawn.config"));
    },
  };
};

export type EventRespawn = ReturnType<typeof makeEventRespawn>;
