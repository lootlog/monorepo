import { alias } from "drizzle-orm/pg-core";
import {
  adapterOperation,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import { eventReadCacheEntry } from "#src/events/catalog/event-read-cache.service";
import { extractEventTimerNpc } from "#src/events/respawn/event-timer-npc";
import { getEventHeroNpcId } from "@lootlog/domain/npc-identity";
import { isObjectRecord } from "@lootlog/schema/records";
import {
  or,
  and,
  desc,
  eq,
  inArray,
  isNull,
  isNotNull,
  sql,
} from "drizzle-orm";
import { Effect, Schema } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventWindowTable,
  eventHeroKillTable,
  eventHeroNpcTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { guildKillTotalTable as organizationKills } from "#src/database/drizzle/kill-statistics.schema";
import { makeTypeJsonCodec, type RedisService } from "#src/redis/redis.service";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import type { EventTimersPort } from "#src/events/respawn/event-timers.port";
import { EventHeroStatsResponse } from "#src/events/kills/event-kill-response.schema";

export const makeEventHeroSummary = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "getOrSetJson">,
  timers: EventTimersPort,
) => {
  const query = adapterOperation("events.hero-summary.drizzle");

  const eventWithHeroes = (guildId: string, eventId: string) =>
    Effect.gen(function* () {
      const rows = yield* query(
        "events.heroSummary.event",
        database
          .select({
            world: eventTable.world,
            hero: {
              id: eventHeroNpcTable.id,
              npcId: eventHeroNpcTable.npcId,
              npcName: eventHeroNpcTable.npcName,
              npcIcon: eventHeroNpcTable.npcIcon,
              npcType: eventHeroNpcTable.npcType,
              npcLvl: eventHeroNpcTable.npcLvl,
            },
          })
          .from(eventTable)
          .leftJoin(
            eventHeroNpcTable,
            and(
              isNull(eventHeroNpcTable.retiredAt),
              eq(eventHeroNpcTable.eventId, eventTable.id),
            ),
          )
          .where(
            and(eq(eventTable.id, eventId), eq(eventTable.guildId, guildId)),
          ),
      );

      const [event] = rows;

      if (!event) return yield* new ResourceNotFoundError("Event not found");

      return {
        world: event.world,
        heroNpcs: rows.flatMap(({ hero }) => (hero ? [hero] : [])),
      };
    });

  const cachedStats = <S extends Schema.ConstraintDecoder<unknown>>(
    guildId: string,
    eventId: string,
    schema: S,
    load: Effect.Effect<S["Type"], unknown>,
  ) => {
    const codec = makeTypeJsonCodec(schema);

    return redis
      .getOrSetJson({
        ...eventReadCacheEntry(guildId, eventId, "hero-stats-v2"),
        codec,
        ttlSeconds: 10,
        factory: load,
        onError: (error) =>
          Effect.logWarning("Event hero stats cache unavailable", error),
      })
      .pipe(withAdapterSpan("events.heroSummary.cache", "events.redis"));
  };

  return {
    getTimers: Effect.fn("listEventHeroTimers")(function* (
      guild: { id: string },
      eventId: string,
    ) {
      const { heroNpcs, world } = yield* eventWithHeroes(guild.id, eventId);

      if (heroNpcs.length === 0) return [];

      const last = alias(eventWindowTable, "last_event_window");

      const [values, windows] = yield* Effect.all(
        [
          timers.getTimersForEventHeroFilters(guild.id, world, heroNpcs),
          query(
            "events.heroSummary.windows",
            database
              .select({
                id: eventWindowTable.id,
                heroNpcId: eventWindowTable.heroNpcId,
                minSpawnTime: eventWindowTable.minSpawnTime,
                maxSpawnTime: eventWindowTable.maxSpawnTime,
                outcome: eventWindowTable.outcome,
              })
              .from(eventWindowTable)
              .where(
                and(
                  inArray(
                    eventWindowTable.heroNpcId,
                    heroNpcs.map((hero) => hero.id),
                  ),
                  or(
                    isNull(eventWindowTable.closedAt),
                    eq(
                      eventWindowTable.id,
                      database
                        .select({ id: last.id })
                        .from(last)
                        .where(eq(last.heroNpcId, eventWindowTable.heroNpcId))
                        .orderBy(desc(last.openedAt))
                        .limit(1),
                    ),
                  ),
                ),
              )
              .orderBy(desc(eventWindowTable.openedAt)),
          ),
        ],
        { concurrency: 2 },
      );

      const byTarget = Map.groupBy(windows, (row) => row.heroNpcId);
      const timersById = Map.groupBy(values, (timer) => timer.npcId);

      const timersByName = Map.groupBy(
        values,
        (timer) => extractEventTimerNpc(timer.npc).name,
      );

      return heroNpcs.flatMap((hero) => {
        const local = byTarget.get(hero.id) ?? [];
        const active = local.find((row) => row.outcome === null);

        const reviews = local.flatMap(
          ({ id, minSpawnTime, maxSpawnTime, outcome }) =>
            outcome === "REVIEW" ? [{ id, minSpawnTime, maxSpawnTime }] : [],
        );

        const shared = (
          hero.npcId === null
            ? timersByName.get(hero.npcName)
            : timersById.get(hero.npcId)
        )?.[0];

        const timer =
          active ?? reviews[0] ?? (local.length === 0 ? shared : undefined);

        if (!timer) return [];
        const npc = isObjectRecord(shared?.npc) ? shared.npc : {};

        return [
          {
            sharedType: timer === shared ? hero.npcType : null,
            heroId: hero.id,
            windowId: active?.id ?? null,
            reviewOnly: !active && reviews.length > 0,
            reviews,
            npcLvl:
              hero.npcLvl ??
              (Schema.is(Schema.Finite)(npc.lvl) ? npc.lvl : null),
            npcId:
              hero.npcId ??
              (timer === shared ? shared.npcId : getEventHeroNpcId(hero)),
            world,
            minSpawnTime: timer.minSpawnTime,
            maxSpawnTime: timer.maxSpawnTime,
            npc:
              active || reviews.length > 0
                ? { name: hero.npcName, icon: hero.npcIcon }
                : extractEventTimerNpc(npc),
          },
        ];
      });
    }),

    getStats: (guild: { id: string }, eventId: string) =>
      cachedStats(
        guild.id,
        eventId,
        Schema.Array(EventHeroStatsResponse),
        Effect.gen(function* () {
          const { world, heroNpcs } = yield* eventWithHeroes(guild.id, eventId);
          const heroIds = heroNpcs.map(({ id }) => id);

          const counts =
            heroIds.length === 0
              ? []
              : yield* query(
                  "events.heroSummary.killCounts",
                  database
                    .select({
                      heroNpcId: eventHeroKillTable.heroNpcId,
                      count: sql<number>`count(*)`,
                    })
                    .from(eventHeroKillTable)
                    .where(
                      and(
                        inArray(eventHeroKillTable.heroNpcId, heroIds),
                        eq(eventHeroKillTable.outcome, "KILL"),
                      ),
                    )
                    .groupBy(eventHeroKillTable.heroNpcId),
                );

          const npcIds = heroNpcs.flatMap(({ npcId }) =>
            npcId === null ? [] : [npcId],
          );

          const npcStats =
            npcIds.length === 0
              ? []
              : yield* query(
                  "events.heroSummary.npcStats",
                  database
                    .selectDistinctOn([organizationKills.npcId], {
                      npcId: organizationKills.npcId,
                      npcProf: organizationKills.npcProf,
                    })
                    .from(organizationKills)
                    .where(
                      and(
                        eq(organizationKills.guildId, guild.id),
                        eq(organizationKills.world, world),
                        inArray(organizationKills.npcId, npcIds),
                        isNotNull(organizationKills.npcProf),
                      ),
                    )
                    .orderBy(
                      organizationKills.npcId,
                      desc(organizationKills.lastKilledAt),
                    ),
                );

          const killsByHero = new Map(
            counts.map(({ heroNpcId, count }) => [heroNpcId, Number(count)]),
          );

          const professions = new Map(
            npcStats.map(({ npcId, npcProf }) => [npcId, npcProf]),
          );

          return heroNpcs.map((hero) => ({
            heroId: hero.id,
            npcId: hero.npcId,
            npcName: hero.npcName,
            npcLvl: hero.npcLvl,
            npcProf:
              hero.npcId === null
                ? null
                : (professions.get(hero.npcId) ?? null),
            killCount: killsByHero.get(hero.id) ?? 0,
          }));
        }),
      ).pipe(Effect.withSpan("getEventHeroStats")),
  };
};

export type EventHeroSummary = ReturnType<typeof makeEventHeroSummary>;
