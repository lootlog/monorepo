import { Schema, Option } from "effect";
import { mapRange, mapDurationSeconds } from "./event-hourly-activity.js";
import { roundEventDisplayValue } from "#src/events/round-event-display-value";
import { clipToWindowSeconds } from "#src/events/monitoring/tracking-window";
import type {
  EventAnalyticsCoverageDto,
  EventAnalyticsHeroCoverageDto,
  EventAnalyticsRarityTotalsDto,
} from "#src/events/analytics/event-analytics.model";
import type { MemberRespawnMapStats } from "#src/events/analytics/event-analytics.spawn-windows";
import type { MemberSummary } from "#src/contracts/shared";

type RankingRow = {
  memberId: number;
  heroNpcName: string;
  totalPoints: number;
  totalKills: number;
  totalTimeSeconds: number;
  avgAfkPercentage: number;
  member: MemberSummary;
};

type AssignmentRow = {
  mapId: string;
  heroNpcId: string;
  memberId: number;
  assignedAt: Date;
  unassignedAt: Date | null;
  member: MemberSummary;
};

type SummaryRow = {
  heroNpcId: string;
  totalWindowSeconds: number;
  windowOpenedAt: Date;
  windowClosedAt: Date;
  totalCoverageSeconds: number;
  totalUncoveredSeconds: number;
  totalUnassignedSeconds: number;
  mapStats: unknown;
};

type AggregatedMember = {
  member: MemberSummary;
  totalPoints: number;
  totalKills: number;
  totalTimeSeconds: number;
  totalAfkSeconds: number;
  totalAssignedSeconds: number;
  maxMapsPerRespawn: number;
  avgMapsPerRespawn: number;
};

export const createEmptyRarityTotals = (): EventAnalyticsRarityTotalsDto => ({
  unique: 0,
  heroic: 0,
  legendary: 0,
});

const mapDurations = Schema.decodeUnknownOption(
  Schema.Array(
    Schema.Struct({
      activeRangeMs: mapRange,
      activeMsByHour: Schema.optionalKey(Schema.Array(Schema.Finite)),
    }),
  ),
);

export function aggregateMembers(
  rankings: RankingRow[],
  assignments: AssignmentRow[],
  respawnStatsByMemberId: ReadonlyMap<number, MemberRespawnMapStats>,
  options: { eventWindowStart: Date; eventWindowEnd: Date },
): Map<number, AggregatedMember> {
  const members = new Map<number, AggregatedMember>();

  for (const ranking of rankings) {
    const existing = members.get(ranking.memberId) ?? {
      member: ranking.member,
      totalPoints: 0,
      totalKills: 0,
      totalTimeSeconds: 0,
      totalAfkSeconds: 0,
      totalAssignedSeconds: 0,
      maxMapsPerRespawn: 0,
      avgMapsPerRespawn: 0,
    };

    existing.totalPoints += ranking.totalPoints;
    existing.totalKills += ranking.totalKills;
    existing.totalTimeSeconds += ranking.totalTimeSeconds;
    existing.totalAfkSeconds += Math.round(
      ranking.totalTimeSeconds * (ranking.avgAfkPercentage / 100),
    );

    members.set(ranking.memberId, existing);
  }

  for (const assignment of assignments) {
    const existing = members.get(assignment.memberId) ?? {
      member: assignment.member,
      totalPoints: 0,
      totalKills: 0,
      totalTimeSeconds: 0,
      totalAfkSeconds: 0,
      totalAssignedSeconds: 0,
      maxMapsPerRespawn: 0,
      avgMapsPerRespawn: 0,
    };

    const durationSeconds = clipToWindowSeconds({
      start: assignment.assignedAt,
      end: assignment.unassignedAt,
      windowStart: options.eventWindowStart,
      windowEnd: options.eventWindowEnd,
    });

    existing.totalAssignedSeconds += durationSeconds;

    members.set(assignment.memberId, existing);
  }

  for (const [memberId, existing] of members) {
    const respawnStats = respawnStatsByMemberId.get(memberId);

    existing.maxMapsPerRespawn = respawnStats?.maxMapsPerRespawn ?? 0;
    existing.avgMapsPerRespawn = respawnStats?.avgMapsPerRespawn ?? 0;
  }

  return members;
}

export function aggregateCoverage(
  summaries: SummaryRow[],
  heroes: Array<{
    id: string;
    npcName: string;
    npcIcon: string | null;
    maps: Array<{ id: string }>;
  }>,
): EventAnalyticsCoverageDto & {
  heroCoverageById: Map<string, EventAnalyticsHeroCoverageDto>;
} {
  const heroCoverageById = new Map<string, EventAnalyticsHeroCoverageDto>();

  const heroCoverageTotals = new Map<
    string,
    {
      coveredSeconds: number;
      possibleSeconds: number;
      totalKills: number;
    }
  >();

  let totalWindowSeconds = 0;
  let totalCoverageSeconds = 0;
  let totalUncoveredSeconds = 0;
  let totalUnassignedSeconds = 0;
  let totalPossibleCoverageSeconds = 0;
  let knownCoverageSeconds = 0;

  for (const hero of heroes) {
    heroCoverageById.set(hero.id, {
      heroNpcId: hero.id,
      npcName: hero.npcName,
      npcIcon: hero.npcIcon,
      mapCount: hero.maps.length,
      totalKills: 0,
      coveragePercentage: 0,
    });
    heroCoverageTotals.set(hero.id, {
      coveredSeconds: 0,
      possibleSeconds: 0,
      totalKills: 0,
    });
  }

  for (const summary of summaries) {
    const heroCoverage = heroCoverageById.get(summary.heroNpcId);
    const heroTotals = heroCoverageTotals.get(summary.heroNpcId);

    const stats = Option.getOrUndefined(mapDurations(summary.mapStats));

    const duration =
      (summary.windowClosedAt.getTime() - summary.windowOpenedAt.getTime()) /
      1000;

    const capacity =
      stats?.reduce((sum, map) => sum + mapDurationSeconds(map, duration), 0) ??
      0;

    const covered =
      capacity > 0 && stats
        ? Math.min(
            capacity,
            stats.every((map) => map.activeMsByHour)
              ? stats.reduce(
                  (sum, map) =>
                    sum + (map.activeMsByHour?.reduce((a, b) => a + b, 0) ?? 0),
                  0,
                ) / 1000
              : summary.totalCoverageSeconds,
          )
        : 0;

    knownCoverageSeconds += covered;
    totalWindowSeconds += summary.totalWindowSeconds;
    totalCoverageSeconds += summary.totalCoverageSeconds;
    totalUncoveredSeconds += summary.totalUncoveredSeconds;
    totalUnassignedSeconds += summary.totalUnassignedSeconds;
    totalPossibleCoverageSeconds += capacity;

    if (heroCoverage && heroTotals) {
      heroTotals.coveredSeconds += covered;
      heroTotals.possibleSeconds += capacity;
      heroTotals.totalKills += 1;
    }
  }

  for (const hero of heroes) {
    const heroCoverage = heroCoverageById.get(hero.id);
    const heroTotals = heroCoverageTotals.get(hero.id);

    if (!heroCoverage || !heroTotals) {
      continue;
    }

    heroCoverage.totalKills = heroTotals.totalKills;
    heroCoverage.coveragePercentage =
      heroTotals.possibleSeconds > 0
        ? roundEventDisplayValue(
            (heroTotals.coveredSeconds / heroTotals.possibleSeconds) * 100,
          )
        : 0;
  }

  const coverageEntries = Array.from(heroCoverageById.values())
    .filter((entry) => entry.totalKills > 0)
    .sort((left, right) => right.coveragePercentage - left.coveragePercentage);

  return {
    totalWindowCount: summaries.length,
    totalWindowSeconds,
    totalCoverageSeconds,
    totalUncoveredSeconds,
    totalUnassignedSeconds,
    coveragePercentage:
      totalPossibleCoverageSeconds > 0
        ? roundEventDisplayValue(
            (knownCoverageSeconds / totalPossibleCoverageSeconds) * 100,
          )
        : 0,
    avgMapsPerSpawnWindow: 0,
    bestHeroCoverage: coverageEntries[0] ?? null,
    roughestHeroCoverage: coverageEntries[coverageEntries.length - 1] ?? null,
    heroCoverageById,
  };
}
