import type { ScoringConfig } from "./event-scoring-revision.js";
import { Effect } from "effect";
import type {
  eventHeroNpcTable,
  eventMapAssignmentHistoryTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import type { EventPoints } from "#src/events/kills/event-points.service";
import {
  analyzeEventKillPresence,
  getPresenceScoringContext,
  mergeIntervals,
  resolveEventScoringWindow,
} from "@lootlog/domain/scoring-presence";
import {
  guardCoverageEdges,
  peakGuardCoverage,
  presenceTotals,
  type PresenceLog,
} from "./event-presence-intervals.js";
import { scoreTarget } from "./event-member-points.js";

type Hero = typeof eventHeroNpcTable.$inferSelect;

type Event = typeof eventTable.$inferSelect;

type Assignment = typeof eventMapAssignmentHistoryTable.$inferSelect;

type GuardInterval = {
  memberId: number;
  mapId: string;
  start: number;
  end: number;
};

function eligibleIntervals(
  mode: Hero["guardMode"],
  assignments: Assignment[],
  logs: PresenceLog[],
  start: number,
  end: number,
  fixed: boolean,
) {
  const manual = assignments.flatMap((row) => {
    const from = Math.max(start, row.assignedAt.getTime());
    const until = Math.min(end, row.unassignedAt?.getTime() ?? end);

    if (
      from > until ||
      (from === until && start !== end) ||
      row.assignedAt.getTime() >= end ||
      (fixed && until < end)
    )
      return [];

    return [
      { memberId: row.memberId, mapId: row.mapId, start: from, end: until },
    ];
  });

  if (mode === "ASSIGNED" || (fixed && mode === "ACTIVE_ASSIGNED"))
    return manual;

  const key = (value: { memberId: number; mapId: string }) =>
    value.memberId + ":" + value.mapId;

  const byMemberMap = Map.groupBy(manual, key);
  const intervals: GuardInterval[] = [];

  for (const log of logs) {
    if (!log.eligible || log.isAfk) continue;
    const from = Math.max(start, log.startedAt.getTime());
    const until = Math.min(end, log.endedAt?.getTime() ?? end);

    if (fixed && until < end) continue;

    if (
      from >= until &&
      !(
        fixed &&
        from === until &&
        until === end &&
        log.startedAt.getTime() < end
      )
    )
      continue;

    if (mode === "AUTOMATIC") {
      intervals.push({
        mapId: log.mapId,
        memberId: log.memberId,
        start: from,
        end: until,
      });
      continue;
    }

    for (const assignment of byMemberMap.get(key(log)) ?? []) {
      const overlapStart = Math.max(from, assignment.start);
      const overlapEnd = Math.min(until, assignment.end);

      if (overlapStart < overlapEnd)
        intervals.push({ ...assignment, start: overlapStart, end: overlapEnd });
    }
  }

  return intervals;
}

export const makeEventKillPoints = (
  pointsService: Pick<EventPoints, "calculateMemberPoints">,
) => ({
  buildKillPoints(params: {
    event: Event;
    heroMaps: Array<{ id: string; mapName: string }>;
    killedAt: Date;
    effectiveKilledAt: Date;
    minSpawnTimeAtKill: Date;
    maxSpawnTimeAtKill: Date;
    trackingWindowStartTime: Date;
    logs: PresenceLog[];
    isFirst: boolean;
    config: ScoringConfig;
    npcId: number | null;
    auto: boolean;
    detection?: { at: Date; mapName: string } | undefined;
  }) {
    const {
      event,
      killedAt,
      effectiveKilledAt,
      trackingWindowStartTime,
      logs,
      isFirst,
    } = params;

    const start = trackingWindowStartTime.getTime();
    const end = effectiveKilledAt.getTime();

    const rules = {
      ...params.config,
      fixed: isFirst ? params.config.fixed : null,
    };

    const mapNames = new Map(
      params.heroMaps.map((map) => [map.id, map.mapName]),
    );

    const confirmationMinutes = Math.max(
      0,
      event.participationConfirmationMinutes,
    );

    const deadline =
      confirmationMinutes > 0
        ? new Date(killedAt.getTime() + confirmationMinutes * 60000)
        : null;

    return (assignments: Assignment[], killId: string) => {
      const eligible = eligibleIntervals(
        rules.fixed !== null && rules.firstSpawnEligibility === "ON_MAP"
          ? "AUTOMATIC"
          : rules.guardMode,
        assignments,
        logs,
        start,
        end,
        rules.fixed !== null,
      );

      const members = Map.groupBy(eligible, (row) => row.memberId);

      const logsByMember = Map.groupBy(
        logs.filter((row) => row.eligible || rules.guardMode === "ASSIGNED"),
        (row) => row.memberId,
      );

      const intervals: Array<[number, number, number]> = [];

      for (const [memberId, rows] of members) {
        for (const interval of mergeIntervals(rows))
          intervals.push([
            memberId,
            interval.start - start,
            interval.end - start,
          ]);
      }

      const analysis = analyzeEventKillPresence({
        window: resolveEventScoringWindow(params),
        participantIds: [...members.keys()],
        intervals: intervals.map(([participantId, from, to]) => ({
          participantId,
          start: new Date(start + from),
          end: new Date(start + to),
        })),
      });

      const peaks: Record<string, [number, number]> = {};
      const edges: ReturnType<typeof guardCoverageEdges> = [];
      const confirmations: Record<string, { presentAtDetection: boolean }> = {};
      const detectedAt = params.detection?.at.getTime();

      const detectedMap = params.heroMaps.filter(
        (m) => m.mapName === params.detection?.mapName,
      );

      const online =
        rules.fixed !== null &&
        rules.firstSpawnEligibility === "ONLINE_ON_WORLD" &&
        rules.guardMode !== "AUTOMATIC";

      const pendingOnline: Record<string, [number, number, boolean, number]> =
        {};

      const verifyFight =
        params.auto &&
        params.npcId !== null &&
        effectiveKilledAt.getTime() === killedAt.getTime();

      const activeGuards: number[] = [];

      const points = [...members].map(([memberId, rows]) => {
        const memberLogs = logsByMember.get(memberId) ?? [];

        const totals = presenceTotals(
          memberLogs,
          trackingWindowStartTime,
          effectiveKilledAt,
        );

        const byMap = Map.groupBy(memberLogs, (row) => row.mapId);

        const mapPresenceData = [...new Set(rows.map((row) => row.mapId))].map(
          (mapId) => {
            const stats = presenceTotals(
              byMap.get(mapId) ?? [],
              trackingWindowStartTime,
              effectiveKilledAt,
            );

            return {
              mapId,
              mapName: mapNames.get(mapId) ?? "",
              presenceTimeSeconds: stats.timeSeconds,
              afkTimeSeconds: stats.afkSeconds,
            };
          },
        );

        const active = guardCoverageEdges(memberLogs, rows);

        if (
          verifyFight &&
          active.some((edge) => edge.time === end && edge.delta === -1)
        )
          activeGuards.push(memberId);
        const coverage = peakGuardCoverage(active);

        for (const edge of active) edges.push(edge);
        peaks[memberId] = [
          coverage.concurrentMaps,
          coverage.concurrentCharacters,
        ];

        if (
          detectedAt !== undefined &&
          detectedMap.length === 1 &&
          memberLogs.some(
            (log) =>
              log.mapId === detectedMap[0]?.id &&
              log.eligible &&
              !log.isAfk &&
              log.startedAt.getTime() <= detectedAt &&
              (!log.endedAt || log.endedAt.getTime() > detectedAt),
          )
        )
          confirmations[memberId] = { presentAtDetection: true };
        const context = getPresenceScoringContext(analysis, memberId);

        const score = scoreTarget(pointsService.calculateMemberPoints, rules, {
          ...context,
          ...coverage,
          evidence: confirmations[memberId],
          eligible: true,
          assignedMembersCount: members.size,
          maxRespawnTime: params.maxSpawnTimeAtKill,
          timeOnMapSeconds: totals.timeSeconds,
          afkPercentage: totals.afkPercentage,
          wasPresent: totals.wasPresent,
        });

        const needsConfirmation =
          deadline !== null && context.memberPresentAtKill;

        if (online)
          pendingOnline[memberId] = [
            totals.timeSeconds,
            totals.afkPercentage,
            totals.wasPresent,
            needsConfirmation ? confirmationMinutes : 0,
          ];

        return {
          killId,
          memberId,
          basePoints: score.basePoints,
          points: score.totalPoints,
          trackingDurationSeconds: context.trackingDurationSeconds,
          trackingDurationPercentage:
            context.trackingDurationPercentage ?? null,
          timeOnMapSeconds: totals.timeSeconds,
          afkPercentage: totals.afkPercentage,
          wasPresent: totals.wasPresent,
          bonusBreakdown: score.appliedBonuses,
          mapPresenceData,
          confirmationDeadlineAt: needsConfirmation ? deadline : null,
          confirmedAt: needsConfirmation ? null : killedAt,
        };
      });

      return Effect.succeed({
        verify: points.length > 0 && (verifyFight || online),
        points: online ? [] : points,
        evidence: {
          version: 1,
          isFirst,
          guardMode: rules.guardMode,
          ...(verifyFight && { fightNpcId: params.npcId, activeGuards }),
          ...(online && points.length > 0 && { pendingOnline }),
          ...(Object.keys(confirmations).length && { confirmations }),
          maxSimultaneousMaps: peakGuardCoverage(edges).concurrentMaps,
          peaks,
          intervals,
        },
      });
    };
  },
});

export type EventKillPoints = ReturnType<typeof makeEventKillPoints>;
