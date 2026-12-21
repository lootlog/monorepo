import { adapterOperation } from "@lootlog/instrumentation/operation";
import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { DateTime, Effect, Schema } from "effect";
import { sum } from "es-toolkit";
import type { Period } from "@lootlog/schema/http-scalars";
import {
  GUILD_TOP_NPCS_DEFAULT_LIMIT,
  GuildKillStatsBody,
  GuildTopNpcsResponse,
  NPC_KILLERS_DEFAULT_LIMIT,
  NpcKillersResponse,
  type GuildKillStatsQuery as GetGuildKillStatsDto,
  type GuildTopNpcsQuery,
} from "#src/contracts/kills/schemas";
import type { MemberSummary } from "#src/contracts/shared";

import type { KillStatsPersistence } from "./kill-stats.repository.js";
import {
  buildKillQueryCacheKey,
  cachedStaleKillQuery,
  type StaleKillQueryCache,
  type KillQueryRole,
  readableRoles,
  visibilityCacheScope,
  visibilityFilter,
} from "./kill-query-support.js";
import {
  fillKillTimeline,
  currentStatsPeriodStart,
  getKillTimelineUnit,
  resolveKillStatsPeriod,
} from "./kill-stats-period.js";

export const makeGuildKillQueries = (
  persistence: KillStatsPersistence,
  cache: StaleKillQueryCache,
) => {
  const protect = adapterOperation("kills");

  const context = (
    accessPolicy: AccessPolicy,
    roles: ReadonlyArray<KillQueryRole>,
  ) => {
    const visibleRoles = readableRoles(roles);

    return {
      filter: visibilityFilter(accessPolicy, visibleRoles),
      cacheScope: visibilityCacheScope(accessPolicy, visibleRoles),
    };
  };

  const getGuildKillStats = (
    guildId: string,
    accessPolicy: AccessPolicy,
    roles: ReadonlyArray<KillQueryRole>,
    query: GetGuildKillStatsDto,
  ) =>
    Effect.gen(function* () {
      const visibility = context(accessPolicy, roles);
      const period = resolveKillStatsPeriod(query.period);
      const periodStart = yield* currentStatsPeriodStart(period);

      const filter = {
        guildId,
        npc: query,
        ...visibility.filter,
        periodStart,
      };

      return yield* protect(
        "kills.guild-overview",
        cachedStaleKillQuery({
          cache,
          key: buildKillQueryCacheKey("guild-overview", guildId, {
            query: { ...query, period },
            visibility: visibility.cacheScope,
          }),
          schema: GuildKillStatsBody,
          load: Effect.gen(function* () {
            const timelineUnit = getKillTimelineUnit(period);

            const [memberStats, guildSummary, { timeline, hourlyWeekday }] =
              yield* Effect.all(
                [
                  persistence.groupMemberStats(filter),
                  persistence.groupGuildSummaries(filter),
                  persistence.guildKillCharts(filter, timelineUnit),
                ],
                { concurrency: "unbounded" },
              );

            const now = yield* DateTime.nowAsDate;

            const killsByType: Record<string, number> = {};
            let guildUniqueKills = 0;

            for (const summary of guildSummary) {
              const uniqueKills = summary.uniqueKills;
              killsByType[summary.npcType] =
                (killsByType[summary.npcType] ?? 0) + uniqueKills;
              guildUniqueKills += uniqueKills;
            }

            const participationsByType: Record<string, number> = {};
            let totalMemberParticipations = 0;

            const ranking = new Map<
              number,
              {
                member: MemberSummary;
                totalParticipations: number;
                participationsByType: Record<string, number>;
              }
            >();

            for (const stat of memberStats) {
              const memberKills = stat.memberKills;
              participationsByType[stat.npcType] =
                (participationsByType[stat.npcType] ?? 0) + memberKills;
              totalMemberParticipations += memberKills;
              const { member } = stat;

              const entry = ranking.get(member.id) ?? {
                member,
                totalParticipations: 0,
                participationsByType: {},
              };

              entry.totalParticipations += memberKills;
              entry.participationsByType[stat.npcType] = memberKills;
              ranking.set(member.id, entry);
            }

            return {
              overview: {
                guildUniqueKills,
                totalMemberParticipations,
                killsByType,
                participationsByType,
              },
              memberRanking: Array.from(ranking.values()).sort(
                (left, right) =>
                  right.totalParticipations - left.totalParticipations ||
                  left.member.id - right.member.id,
              ),
              timeline: {
                unit: timelineUnit,
                untimedKills: periodStart
                  ? 0
                  : Math.max(0, guildUniqueKills - sum([...timeline.values()])),
                points: fillKillTimeline(
                  timeline,
                  timelineUnit,
                  periodStart,
                  now,
                ),
              },
              hourlyWeekday,
            };
          }),
        }).pipe(
          Effect.map(({ value, computedAt }) => ({ ...value, computedAt })),
        ),
      );
    });

  const getGuildTopNpcs = (
    guildId: string,
    accessPolicy: AccessPolicy,
    roles: ReadonlyArray<KillQueryRole>,
    query: GuildTopNpcsQuery,
  ) =>
    Effect.gen(function* () {
      const visibility = context(accessPolicy, roles);
      const limit = query.limit ?? GUILD_TOP_NPCS_DEFAULT_LIMIT;
      const period = resolveKillStatsPeriod(query.period);
      const periodStart = yield* currentStatsPeriodStart(period);

      return yield* protect(
        "kills.guild-top-npcs",
        cachedStaleKillQuery({
          cache,
          key: buildKillQueryCacheKey("guild-top-npcs", guildId, {
            query: { ...query, limit, period },
            visibility: visibility.cacheScope,
          }),
          schema: GuildTopNpcsResponse,
          load: persistence
            .topGuildNpcs(
              {
                guildId,
                npc: query,
                ...visibility.filter,
                periodStart,
              },
              limit,
            )
            .pipe(Effect.map((topNpcs) => ({ topNpcs }))),
        }).pipe(Effect.map(({ value }) => value)),
      );
    });

  const getNpcKillers = (
    guildId: string,
    accessPolicy: AccessPolicy,
    roles: ReadonlyArray<KillQueryRole>,
    npcId: number,
    limit = NPC_KILLERS_DEFAULT_LIMIT,
    world?: string,
    requestedPeriod?: Period,
  ) =>
    Effect.gen(function* () {
      const visibility = context(accessPolicy, roles);
      const period = resolveKillStatsPeriod(requestedPeriod);
      const periodStart = yield* currentStatsPeriodStart(period);

      const filter = {
        guildId,
        npcId,
        npc: { world },
        ...visibility.filter,
        periodStart,
      };

      return yield* protect(
        "kills.guild-npc-killers",
        cachedStaleKillQuery({
          cache,
          key: buildKillQueryCacheKey("guild-npc-killers", guildId, {
            limit,
            npcId,
            period,
            visibility: visibility.cacheScope,
            world,
          }),
          schema: Schema.NullOr(NpcKillersResponse),
          load: Effect.gen(function* () {
            const [killers, summary, memberNpc] = yield* Effect.all(
              [
                persistence.topNpcKillers(filter, limit),
                persistence.guildNpcSummary(filter),
                persistence.findMemberNpcMetadata(filter),
              ],
              { concurrency: "unbounded" },
            );

            const npc =
              memberNpc ??
              summary ??
              (world || periodStart
                ? yield* persistence.guildNpcSummary({
                    guildId,
                    npcId,
                    ...visibility.filter,
                  })
                : undefined);

            if (!npc) return null;

            return {
              npc: {
                ...npc,
                uniqueGuildKills: summary?.uniqueGuildKills ?? 0,
                totalMemberParticipations:
                  killers[0]?.totalMemberParticipations ?? 0,
              },
              killers: killers.map(({ member, participationCount }) => ({
                member,
                participationCount,
              })),
            };
          }),
        }).pipe(Effect.map(({ value }) => value)),
      );
    });

  return {
    getGuildKillStats,
    getGuildTopNpcs,
    getNpcKillers,
  } as const;
};

export type GuildKillQueries = ReturnType<typeof makeGuildKillQueries>;
