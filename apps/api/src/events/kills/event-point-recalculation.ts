import { OperationError } from "@lootlog/instrumentation/operation";
import {
  getTrackingDurationSecondsForRanking,
  isKillPointCountedInRanking,
  KILL_POINT_ADJUSTMENTS_TRACKED_SINCE,
  roundPoints,
} from "#src/events/kills/event-ranking-policy";
import { invalidateEventCache } from "#src/events/catalog/event-cache-invalidation";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import {
  normalizeEventScoringMode,
  normalizeEventScoringRules,
} from "@lootlog/domain/scoring";
import {
  analyzeEventKillPresence,
  resolveEventScoringWindow,
  resolveKillPresenceState,
  type PresenceInterval,
  type EventKillPresence,
  getPresenceScoringContext,
} from "@lootlog/domain/scoring-presence";
import { resolveEventWindowStart } from "#src/events/respawn/resolve-event-window-start";
import { calculateMemberPoints } from "#src/events/kills/event-member-points";
import type { EventPointsStore } from "#src/events/kills/event-points.repository";
import {
  calculateTrackingDurationSeconds,
  clipIntervalToWindow,
  getTrackingWindowDurationSeconds,
} from "#src/events/monitoring/tracking-window";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { eventTable } from "#src/database/drizzle/event.schema";
import type { RedisService } from "#src/redis/redis.service";
import { getEventWrappedCachePattern } from "#src/shared/cache";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";

export interface EventPointRecalculator {
  readonly recalculate: (
    eventId: string,
    basePointsPerKill: number,
  ) => Effect.Effect<void, unknown>;
}

export const makeEventPointRecalculation =
  (
    database: typeof ApiDatabase.Service,
    redis: Pick<RedisService, "invalidateScopes" | "deleteByPattern">,
    points: EventPointRecalculator,
  ) =>
  (guild: { id: string }, eventId: string) =>
    Effect.gen(function* () {
      const rows = yield* database
        .select({
          id: eventTable.id,
          basePointsPerKill: eventTable.basePointsPerKill,
        })
        .from(eventTable)
        .where(
          and(eq(eventTable.id, eventId), eq(eventTable.guildId, guild.id)),
        )
        .limit(1)
        .pipe(
          Effect.mapError(
            (cause) =>
              new OperationError({
                operation: "events.points.findEvent",
                cause,
              }),
          ),
        );

      const event = rows[0];

      if (!event) {
        return yield* new ResourceNotFoundError("Event not found");
      }

      yield* points.recalculate(event.id, event.basePointsPerKill);
      yield* invalidateEventCache(
        redis,
        guild.id,
        eventId,
        "Failed to invalidate event cache",
        getEventWrappedCachePattern(guild.id, eventId),
      );

      return { success: true };
    }).pipe(Effect.withSpan("recalculateEventPoints"));

export type EventPointRecalculation = ReturnType<
  typeof makeEventPointRecalculation
>;

function resolveManualAdjustmentPoints(
  adjustments: ReadonlyMap<string, number>,
  existingRanking?: { id: string },
): number {
  return roundPoints(
    (existingRanking && adjustments.get(existingRanking.id)) ?? 0,
  );
}

function createRankingKey(params: {
  memberId: number;
  heroNpcName: string;
}): string {
  return `${params.memberId}:${params.heroNpcName}`;
}

function intervalsForWindow(
  history: readonly PresenceInterval[],
  windowStart: Date,
  windowEnd: Date,
) {
  const relevant: PresenceInterval[] = [];

  for (const interval of history) {
    if (interval.start.getTime() > windowEnd.getTime()) break;

    if (interval.end && interval.end.getTime() < windowStart.getTime())
      continue;
    relevant.push(interval);
  }

  return relevant;
}

function calculateTrackingMetricsForKill(
  history: readonly PresenceInterval[],
  windowStart: Date,
  windowEnd: Date,
) {
  const intervals = intervalsForWindow(history, windowStart, windowEnd);
  const trackingIntervals: Array<{ start: Date; end: Date }> = [];

  for (const interval of intervals) {
    const clippedInterval = clipIntervalToWindow({
      start: interval.start,
      end: interval.end ?? windowEnd,
      windowStart,
      windowEnd,
    });

    if (clippedInterval && clippedInterval.end > clippedInterval.start) {
      trackingIntervals.push(clippedInterval);
    }
  }

  const trackingDurationSeconds =
    calculateTrackingDurationSeconds(trackingIntervals);

  const duration = getTrackingWindowDurationSeconds({
    killedAt: windowEnd,
    minSpawnTimeAtKill: windowStart,
  });

  return {
    ...resolveKillPresenceState({ intervals, windowStart, windowEnd }),
    trackingDurationSeconds,
    trackingDurationPercentage:
      duration > 0
        ? Math.min(100, Math.round((trackingDurationSeconds / duration) * 100))
        : undefined,
  };
}

export const makeEventPointsRecalculator = (
  repository: Pick<
    EventPointsStore,
    | "findEvent"
    | "findRankings"
    | "findRankingAdjustments"
    | "findKillPointsForEvent"
    | "findWindowSummaries"
    | "findAssignments"
    | "applyRecalculation"
  >,
  emitRankingUpdateByEventId: (eventId: string) => Effect.Effect<void, unknown>,
) => {
  const loadPresence = Effect.fnUntraced(function* (
    killPoints: Effect.Success<
      ReturnType<EventPointsStore["findKillPointsForEvent"]>
    >,
    advanced: boolean,
  ) {
    const pointsByKill = Map.groupBy(killPoints, (point) => point.killId);

    const windowSummaries = yield* repository.findWindowSummaries([
      ...pointsByKill.keys(),
    ]);

    const windowOpenedAtByKillId = new Map(
      windowSummaries.map((summary) => [
        summary.killId,
        summary.windowOpenedAt,
      ]),
    );

    const heroByMap = new Map<string, string>();
    const allMemberIds = new Set<number>();
    let latest = -Infinity;
    let earliest = Infinity;

    for (const [killId, points] of pointsByKill) {
      const kill = points[0]?.kill;

      if (!kill) continue;

      for (const map of kill.heroNpc.maps)
        heroByMap.set(map.id, kill.heroNpc.id);

      for (const point of points) allMemberIds.add(point.memberId);
      latest = Math.max(latest, kill.killedAt.getTime());
      earliest = Math.min(
        earliest,
        resolveEventWindowStart({
          killedAt: kill.killedAt,
          minSpawnTimeAtKill: kill.minSpawnTimeAtKill,
          windowOpenedAt: windowOpenedAtByKillId.get(killId),
        }).getTime(),
        kill.minSpawnTimeAtKill.getTime(),
      );
    }

    const assignmentHistory = yield* repository.findAssignments(
      [...heroByMap.keys()],
      [...allMemberIds],
      new Date(latest),
      new Date(earliest),
    );

    const intervalsByHero = new Map<string, Map<number, PresenceInterval[]>>();

    for (const [heroId, assignments] of Map.groupBy(assignmentHistory, (row) =>
      heroByMap.get(row.mapId),
    )) {
      if (heroId === undefined) continue;
      intervalsByHero.set(
        heroId,
        Map.groupBy(
          assignments.map(({ memberId, assignedAt, unassignedAt }) => ({
            participantId: memberId,
            start: assignedAt,
            end: unassignedAt,
          })),
          (interval) => interval.participantId,
        ),
      );
    }

    const analysisByKill = new Map<string, EventKillPresence>();

    if (advanced) {
      for (const [killId, points] of pointsByKill) {
        const kill = points[0]?.kill;

        if (!kill) continue;

        const participantIds = points.map((point) => point.memberId);

        const intervals = intervalsByHero.get(kill.heroNpc.id);
        const window = resolveEventScoringWindow(kill);
        analysisByKill.set(
          killId,
          analyzeEventKillPresence({
            window,
            participantIds,
            intervals: participantIds.flatMap((id) => {
              const history = intervals?.get(id) ?? [];

              const relevant = intervalsForWindow(
                history,
                window.start ?? window.end,
                window.end,
              );

              return relevant.length > 0 ? relevant : history;
            }),
          }),
        );
      }
    }

    return { pointsByKill, analysisByKill, intervalsByHero };
  });

  const recalculateEventPointsWithCurrentRules = Effect.fn(
    "events.points.recalculate",
  )(function* (eventId: string) {
    const event = yield* repository.findEvent(eventId);

    if (!event) {
      return;
    }

    const scoringMode = normalizeEventScoringMode(event.scoringMode);

    const scoringRules =
      scoringMode === "ADVANCED"
        ? normalizeEventScoringRules(event.scoringRules)
        : null;

    const existingRankings = yield* repository.findRankings(eventId);

    const rankingAdjustments = yield* repository.findRankingAdjustments(
      eventId,
      KILL_POINT_ADJUSTMENTS_TRACKED_SINCE,
    );

    const existingRankingsByKey = new Map(
      existingRankings.map((ranking) => [
        createRankingKey({
          memberId: ranking.memberId,
          heroNpcName: ranking.heroNpcName,
        }),
        ranking,
      ]),
    );

    const killPoints = yield* repository.findKillPointsForEvent(eventId);

    if (killPoints.length === 0) {
      return;
    }

    const { pointsByKill, analysisByKill, intervalsByHero } =
      yield* loadPresence(killPoints, scoringMode === "ADVANCED");

    const rankingMap = new Map<
      string,
      {
        memberId: number;
        heroNpcName: string;
        totalPoints: number;
        totalKills: number;
        totalTimeSeconds: number;
        afkSum: number;
        hasManualAdjustment: boolean;
      }
    >();

    const killPointUpdates: Parameters<
      EventPointsStore["applyRecalculation"]
    >[0] = [];

    const scoreKillPoint = (killPoint: (typeof killPoints)[number]) => {
      const { kill, memberId } = killPoint;
      const analysis = analysisByKill.get(killPoint.killId);
      const trackingWindowStartTime = resolveEventWindowStart(kill);

      const memberState =
        analysis && analysis.window.end.getTime() === kill.killedAt.getTime()
          ? getPresenceScoringContext(analysis, memberId)
          : calculateTrackingMetricsForKill(
              intervalsByHero.get(kill.heroNpc.id)?.get(memberId) ?? [],
              trackingWindowStartTime,
              kill.killedAt,
            );

      const { trackingDurationSeconds, trackingDurationPercentage } =
        memberState;

      const { totalPoints, basePoints, appliedBonuses } = calculateMemberPoints(
        {
          scoringMode,
          scoringRules,
          eligible: true,
          trackingDurationPercentage,
          trackingDurationSeconds,
          assignedMembersCount: pointsByKill.get(killPoint.killId)?.length ?? 1,
          killTime: kill.killedAt,
          respawnStartTime: trackingWindowStartTime,
          maxRespawnTime: kill.maxSpawnTimeAtKill,
          memberLeaveTime: memberState.memberPresentAtKill
            ? null
            : memberState.memberLeaveTime,
          memberPresentAtKill: memberState.memberPresentAtKill,
          timeOnMapSeconds: killPoint.timeOnMapSeconds,
          afkPercentage: killPoint.afkPercentage,
          wasPresent: killPoint.wasPresent,
          presence: analysis ? { analysis, participantId: memberId } : null,
        },
      );

      const effectivePoints = roundPoints(
        totalPoints + killPoint.manualAdjustmentPoints,
      );

      return {
        id: killPoint.id,
        basePoints,
        points: effectivePoints,
        trackingDurationSeconds,
        trackingDurationPercentage: trackingDurationPercentage ?? null,
        bonusBreakdown: appliedBonuses,
      };
    };

    for (const killPoint of killPoints) {
      const update = scoreKillPoint(killPoint);
      killPointUpdates.push(update);

      if (!isKillPointCountedInRanking(killPoint)) continue;

      const { memberId } = killPoint;
      const heroNpcName = killPoint.kill.heroNpc.npcName;
      const key = createRankingKey({ memberId, heroNpcName });

      const ranking = rankingMap.get(key) ?? {
        memberId,
        heroNpcName,
        totalPoints: 0,
        totalKills: 0,
        totalTimeSeconds: 0,
        afkSum: 0,
        hasManualAdjustment: false,
      };

      ranking.totalPoints = roundPoints(ranking.totalPoints + update.points);
      ranking.totalKills += 1;
      ranking.totalTimeSeconds += getTrackingDurationSecondsForRanking(update);
      ranking.afkSum += killPoint.afkPercentage;
      ranking.hasManualAdjustment ||= killPoint.manualAdjustmentPoints !== 0;
      rankingMap.set(key, ranking);
    }

    const rankingChanges: Parameters<
      EventPointsStore["applyRecalculation"]
    >[1] = { updates: [], creates: [], deletes: [] };

    for (const [rankingKey, ranking] of rankingMap) {
      const existingRanking = existingRankingsByKey.get(rankingKey);

      const manualAdjustmentPoints = resolveManualAdjustmentPoints(
        rankingAdjustments,
        existingRanking,
      );

      const persistedRankingData = {
        totalPoints: roundPoints(ranking.totalPoints + manualAdjustmentPoints),
        manualAdjustmentPoints,
        totalKills: ranking.totalKills,
        totalTimeSeconds: ranking.totalTimeSeconds,
        avgAfkPercentage:
          Math.round((ranking.afkSum / ranking.totalKills) * 100) / 100,
        pointsModified:
          manualAdjustmentPoints !== 0 || ranking.hasManualAdjustment,
      };

      if (existingRanking) {
        rankingChanges.updates.push({
          id: existingRanking.id,
          ...persistedRankingData,
        });
        continue;
      }

      rankingChanges.creates.push({
        eventId,
        memberId: ranking.memberId,
        heroNpcName: ranking.heroNpcName,
        ...persistedRankingData,
      });
    }

    for (const [rankingKey, existingRanking] of existingRankingsByKey) {
      if (rankingMap.has(rankingKey)) {
        continue;
      }

      const manualAdjustmentPoints = resolveManualAdjustmentPoints(
        rankingAdjustments,
        existingRanking,
      );

      if (manualAdjustmentPoints !== 0) {
        rankingChanges.updates.push({
          id: existingRanking.id,
          totalPoints: manualAdjustmentPoints,
          manualAdjustmentPoints,
          totalKills: 0,
          totalTimeSeconds: 0,
          avgAfkPercentage: 0,
          pointsModified: true,
        });
        continue;
      }

      rankingChanges.deletes.push(existingRanking.id);
    }

    yield* repository.applyRecalculation(killPointUpdates, rankingChanges);

    yield* emitRankingUpdateByEventId(eventId);
  });

  return recalculateEventPointsWithCurrentRules;
};
