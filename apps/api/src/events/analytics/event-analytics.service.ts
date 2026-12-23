import { warsawParts } from "./event-hourly-activity.js";
import { filterHeroesByLevel } from "@lootlog/domain/event-hero-visibility";
import type { EventReadCache } from "#src/events/catalog/event-read-cache.service";
import { buildLootVisibilityCacheScope } from "#src/loots/loot-visibility-cache";
import { roundEventDisplayValue } from "#src/events/round-event-display-value";
import {
  createAccessPolicy,
  getEffectiveCapabilities,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { Capability } from "@lootlog/schema/permissions";
import type {
  guildTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import type { LootsQuery } from "#src/contracts/loots/schemas";
import type { LootsOperations } from "#src/loots/loots.operations";
import { Clock, Effect } from "effect";
import { EventAnalyticsResponse } from "#src/contracts/events/schemas";
import type {
  EventAnalyticsHeroDto,
  EventAnalyticsLootHeroDto,
  EventAnalyticsResponseDto,
} from "#src/events/analytics/event-analytics.model";
import { selectEventAnalyticsLeader } from "#src/events/analytics/select-event-analytics-leader";
import type { EventAnalyticsStore } from "#src/events/analytics/event-analytics.repository";
import { summarizeSpawnWindowAssignments } from "#src/events/analytics/event-analytics.spawn-windows";
import {
  aggregateCoverage,
  aggregateMembers,
  createEmptyRarityTotals,
} from "#src/events/analytics/event-analytics.aggregates";

type Guild = typeof guildTable.$inferSelect;

type Role = typeof roleTable.$inferSelect;

export const makeEventAnalytics = (
  repository: EventAnalyticsStore,
  cache: Pick<EventReadCache, "getOrSet" | "getEventEntry">,
  lootsService: Pick<
    LootsOperations,
    "summarizeEventLoots" | "fetchLootsByGuildId"
  >,
) => {
  function getAnalytics(
    guild: Guild,
    eventId: string,
    permissions: Capability[],
    roles: Role[],
  ) {
    return cache
      .getOrSet(
        cache.getEventEntry(
          guild.id,
          eventId,
          "analytics",
          buildLootVisibilityCacheScope(permissions, roles),
        ),
        EventAnalyticsResponse,
        () => getAnalyticsUncached(guild, eventId, permissions, roles),
      )
      .pipe(Effect.withSpan("showEventAnalytics"));
  }

  function getAnalyticsUncached(
    guild: Guild,
    eventId: string,
    permissions: Capability[],
    roles: Role[],
  ) {
    return Effect.gen(function* () {
      const source = yield* repository.findEvent(guild.id, eventId);

      if (!source) return yield* new ResourceNotFoundError("Event not found");

      const event = {
        ...source,
        heroNpcs: filterHeroesByLevel(source.heroNpcs, roles, permissions),
      };

      const eventWindowStart = event.startsAt ?? event.createdAt;

      const now = yield* Clock.currentTimeMillis;

      const eventWindowEnd = new Date(
        Math.min(now, event.endsAt?.getTime() ?? now),
      );

      const heroIds = event.heroNpcs.map((hero) => hero.id);

      const policy = createAccessPolicy({ capabilities: permissions });

      const [rankings, kills, windowSummaries, assignments, lootSummary] =
        yield* Effect.all(
          [
            repository.findRankings(
              eventId,
              event.heroNpcs.map((hero) => hero.npcName),
            ),
            repository.findKills(heroIds),
            repository.findSummaries(heroIds),
            repository.findAssignments(heroIds),
            policy.allows(Capability.LOOTLOG_LOOTS_READ) && heroIds.length
              ? lootsService.summarizeEventLoots(guild, policy, roles, {
                  eventScope: { guildId: guild.id, eventId, heroIds },
                  world: event.world,
                  createdAtMin: eventWindowStart.toISOString(),
                  createdAtMax: eventWindowEnd.toISOString(),
                })
              : Effect.succeed({
                  lootCount: 0,
                  npcs: [],
                  rarityTotals: createEmptyRarityTotals(),
                }),
          ],
          { concurrency: "unbounded" },
        );

      const { avgMapsPerSpawnWindow, memberStats } =
        summarizeSpawnWindowAssignments(kills, assignments);

      const members = aggregateMembers(rankings, assignments, memberStats, {
        eventWindowStart,
        eventWindowEnd,
      });

      const heroLoots = new Map(
        lootSummary.npcs.map(
          ({ heroId, encounters, unique, heroic, legendary }) => [
            heroId,
            {
              totalLoots: encounters,
              rarityTotals: {
                unique: unique ?? 0,
                heroic: heroic ?? 0,
                legendary: legendary ?? 0,
              },
            },
          ],
        ),
      );

      const coverage = aggregateCoverage(windowSummaries, event.heroNpcs);

      const killsByHero = Map.groupBy(kills, (row) => row.heroNpcId);

      const heroEntries: EventAnalyticsHeroDto[] = event.heroNpcs
        .map((hero) => {
          const heroRankings = rankings.filter(
            (ranking) => ranking.heroNpcName === hero.npcName,
          );

          const totalPoints = heroRankings.reduce(
            (sum, ranking) => sum + ranking.totalPoints,
            0,
          );

          const totalKills = killsByHero.get(hero.id)?.length ?? 0;

          const topHunter = selectEventAnalyticsLeader(
            heroRankings,
            (ranking) => ranking.totalKills,
          );

          return {
            heroNpcId: hero.id,
            npcId: hero.npcId,
            npcName: hero.npcName,
            npcIcon: hero.npcIcon,
            mapCount: hero.maps.length,
            totalKills,
            totalPoints: roundEventDisplayValue(totalPoints),
            coveragePercentage: roundEventDisplayValue(
              coverage.heroCoverageById.get(hero.id)?.coveragePercentage ?? 0,
            ),
            rarityTotals:
              heroLoots.get(hero.id)?.rarityTotals ?? createEmptyRarityTotals(),
            topHunter,
          };
        })
        .sort((left, right) => right.totalKills - left.totalKills);

      const killsByHour = new Map<number, number>();

      for (const kill of kills) {
        const hour = warsawParts(kill.killedAt.getTime()).hour;
        killsByHour.set(hour, (killsByHour.get(hour) ?? 0) + 1);
      }

      let busiestHour: number | null = null;
      let busiestHourKills = 0;

      for (const [hour, count] of killsByHour.entries()) {
        if (count > busiestHourKills) {
          busiestHour = hour;
          busiestHourKills = count;
        }
      }

      const totalPoints = Array.from(members.values()).reduce(
        (sum, member) => sum + member.totalPoints,
        0,
      );

      const totalTrackedSeconds = Array.from(members.values()).reduce(
        (sum, member) => sum + member.totalTimeSeconds,
        0,
      );

      const totalAfkSeconds = Array.from(members.values()).reduce(
        (sum, member) => sum + member.totalAfkSeconds,
        0,
      );

      const totalLoots = lootSummary.lootCount;

      const totalRarityTotals = lootSummary.rarityTotals;

      const memberList = Array.from(members.values());

      const response: EventAnalyticsResponseDto = {
        generatedAt: new Date(yield* Clock.currentTimeMillis).toISOString(),
        event: {
          id: event.id,
          name: event.name,
          world: event.world,
          startsAt: event.startsAt?.toISOString() ?? null,
          endsAt: event.endsAt?.toISOString() ?? null,
          heroCount: event.heroNpcs.length,
          mapCount: event.heroNpcs.reduce(
            (sum, hero) => sum + hero.maps.length,
            0,
          ),
          spawnCount: kills.length,
        },
        overview: {
          totalKills: kills.length,
          participantCount: memberList.length,
          totalPoints: roundEventDisplayValue(totalPoints),
          totalTrackedSeconds,
          totalAfkSeconds,
          coveragePercentage: roundEventDisplayValue(
            coverage.coveragePercentage,
          ),
          avgMapsPerSpawnWindow: roundEventDisplayValue(avgMapsPerSpawnWindow),
          busiestHour,
          busiestHourKills,
          totalLoots,
          rarityTotals: totalRarityTotals,
        },
        leaders: {
          topHunter: selectEventAnalyticsLeader(
            memberList,
            (member) => member.totalKills,
          ),
          topScorer: selectEventAnalyticsLeader(
            memberList,
            (member) => member.totalPoints,
          ),
          longestDuty: selectEventAnalyticsLeader(
            memberList,
            (member) => member.totalAssignedSeconds,
          ),
          topAfk: selectEventAnalyticsLeader(
            memberList,
            (member) => member.totalAfkSeconds,
          ),
          mostFlexible: selectEventAnalyticsLeader(
            memberList,
            (member) => member.maxMapsPerRespawn,
            (member) => member.avgMapsPerRespawn,
          ),
          topEfficiency: selectEventAnalyticsLeader(
            memberList.filter((member) => member.totalKills > 0),
            (member) => member.totalPoints / member.totalKills,
            (member) => member.totalKills,
          ),
        },
        coverage: {
          totalWindowCount: windowSummaries.length,
          totalWindowSeconds: coverage.totalWindowSeconds,
          totalCoverageSeconds: coverage.totalCoverageSeconds,
          totalUncoveredSeconds: coverage.totalUncoveredSeconds,
          totalUnassignedSeconds: coverage.totalUnassignedSeconds,
          coveragePercentage: roundEventDisplayValue(
            coverage.coveragePercentage,
          ),
          avgMapsPerSpawnWindow: roundEventDisplayValue(avgMapsPerSpawnWindow),
          bestHeroCoverage: coverage.bestHeroCoverage,
          roughestHeroCoverage: coverage.roughestHeroCoverage,
        },
        heroes: heroEntries,
        loot: {
          totalLoots,
          rarityTotals: totalRarityTotals,
          heroBreakdown: event.heroNpcs
            .map((hero): EventAnalyticsLootHeroDto => ({
              heroNpcId: hero.id,
              npcName: hero.npcName,
              npcIcon: hero.npcIcon,
              totalLoots: heroLoots.get(hero.id)?.totalLoots ?? 0,
              rarityTotals:
                heroLoots.get(hero.id)?.rarityTotals ??
                createEmptyRarityTotals(),
            }))
            .sort((left, right) => right.totalLoots - left.totalLoots),
        },
      };

      return response;
    });
  }

  const listLoots = Effect.fn("events.listLoots")(function* (
    guild: Guild,
    eventId: string,
    roles: Role[],
    policy: AccessPolicy,
    {
      heroId,
      killId,
      ...page
    }: Pick<LootsQuery, "cursor" | "limit"> & {
      heroId?: string;
      killId?: string;
    },
  ) {
    const event = yield* repository.findLootScope(guild.id, eventId);

    if (!event) return yield* new ResourceNotFoundError("Event not found");

    const heroIds = filterHeroesByLevel(
      event.heroes,
      roles,
      getEffectiveCapabilities(policy),
    )
      .filter((hero) => !heroId || hero.id === heroId)
      .map((hero) => hero.id)
      .sort();

    if (heroId && !heroIds.length)
      return yield* new ResourceNotFoundError("Target not found");

    const kill = killId
      ? yield* repository.findLootKill(heroIds, killId)
      : undefined;

    if (killId && !kill)
      return yield* new ResourceNotFoundError("Kill not found");
    const start = (event.startsAt ?? event.createdAt).getTime();
    const end = event.endsAt?.getTime();
    const min = kill ? Math.max(start, kill.killedAt.getTime() - 15000) : start;

    const max = kill
      ? Math.min(end ?? Infinity, kill.killedAt.getTime() + 15000)
      : end;

    return yield* lootsService.fetchLootsByGuildId(guild, policy, roles, {
      ...page,
      world: event.world,
      createdAtMin: new Date(min).toISOString(),
      createdAtMax: max === undefined ? undefined : new Date(max).toISOString(),
      eventScope: {
        guildId: guild.id,
        eventId,
        heroIds: kill ? [kill.heroId] : heroIds,
      },
    });
  });

  return { getAnalytics, listLoots };
};

export type EventAnalytics = ReturnType<typeof makeEventAnalytics>;
