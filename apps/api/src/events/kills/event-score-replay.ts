import { getEffectiveWindowEndAt } from "../monitoring/tracking-window.js";
import { scoringRevision, scoringConfig } from "./event-scoring-revision.js";
import {
  getTrackingDurationSecondsForRanking,
  isKillPointCountedInRanking,
  KILL_POINT_ADJUSTMENTS_TRACKED_SINCE,
  roundPoints,
} from "#src/events/kills/event-ranking-policy";

import { Effect, Schema } from "effect";
import {
  analyzeEventKillPresence,
  resolveEventScoringWindow,
  getPresenceScoringContext,
} from "@lootlog/domain/scoring-presence";
import { calculateMemberPoints, scoreTarget } from "./event-member-points.js";
import type { EventPointsStore } from "./event-points.repository.js";
import { evidenceSchema } from "./event-attendance.js";
import type { Changes, Scope } from "./event-point-recalculation.js";
import {
  ResourceConflictError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";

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

function prepareRevisions(
  eventId: string,
  event: Parameters<typeof scoringConfig>[0],
  selected: Effect.Success<
    ReturnType<EventPointsStore["findKillPointsForEvent"]>
  >,
  originalRules: ReturnType<typeof scoringConfig> | undefined,
  fingerprint: Bun.CryptoHasher,
) {
  const revisions: Parameters<EventPointsStore["applyRecalculation"]>[2] = [];
  const configs = new Map<string, ReturnType<typeof scoringConfig>>();

  for (const [id, points] of Map.groupBy(
    selected,
    (point) => point.kill.heroNpc.id,
  )) {
    const hero = points[0]?.kill.heroNpc;

    if (!hero) continue;
    const config = originalRules ?? scoringConfig(event, hero);
    configs.set(id, config);
    const revision = scoringRevision(eventId, config);
    fingerprint.update(revision.id);

    if (!originalRules)
      revisions.push({
        revision,
        killIds: [...new Set(points.map((point) => point.killId))],
      });
  }

  return { configs, revisions };
}

export const makeEventPointsRecalculator = (
  repository: Pick<
    EventPointsStore,
    | "findEvent"
    | "findRankings"
    | "findRankingAdjustments"
    | "findKillPointsForEvent"
    | "findScoringEvidence"
    | "withEventLock"
    | "findAssignments"
    | "applyRecalculation"
  >,
  emitRankingUpdateByEventId: (eventId: string) => Effect.Effect<void, unknown>,
) => {
  const loadPresence = Effect.fnUntraced(function* (
    eventId: string,
    killPoints: Effect.Success<
      ReturnType<EventPointsStore["findKillPointsForEvent"]>
    >,
  ) {
    const pointsByKill = Map.groupBy(killPoints, (point) => point.killId);

    const evidenceRows = yield* repository.findScoringEvidence(eventId, [
      ...pointsByKill.keys(),
    ]);

    const byKill = new Map(
      evidenceRows.flatMap((row) =>
        row.evidence === null
          ? []
          : [
              [
                row.id,
                Schema.decodeUnknownSync(evidenceSchema)(row.evidence),
              ] as const,
            ],
      ),
    );

    const withoutEvidence = killPoints.filter(
      (point) => !byKill.has(point.killId),
    );

    const byMap = new Map(
      withoutEvidence.flatMap((point) =>
        point.kill.heroNpc.maps.map((map) => [map.id, map.heroNpcId] as const),
      ),
    );

    const bounds = withoutEvidence.reduce(
      (range, { kill }) => ({
        from: Math.min(range.from, kill.minSpawnTimeAtKill.getTime()),
        to: Math.max(range.to, kill.killedAt.getTime()),
      }),
      { from: Infinity, to: -Infinity },
    );

    const assignments =
      withoutEvidence.length === 0
        ? []
        : yield* repository.findAssignments(
            [...byMap.keys()],
            [...new Set(withoutEvidence.map((point) => point.memberId))],
            new Date(bounds.to),
            new Date(bounds.from),
          );

    const byTarget = Map.groupBy(assignments, (row) => byMap.get(row.mapId));

    return new Map(
      [...pointsByKill].flatMap(([id, points]) => {
        const kill = points[0]?.kill;

        if (!kill) return [];
        const window = resolveEventScoringWindow(kill);
        const start = (window.start ?? window.end).getTime();
        const evidence = byKill.get(id);
        const members = new Set(points.map((point) => point.memberId));

        const intervals = evidence
          ? evidence.intervals.map(([participantId, from, to]) => ({
              participantId,
              start: new Date(start + from),
              end: new Date(start + to),
            }))
          : (byTarget.get(kill.heroNpc.id) ?? []).flatMap((row) =>
              members.has(row.memberId) &&
              row.assignedAt <= window.end &&
              (!row.unassignedAt || row.unassignedAt.getTime() >= start)
                ? [
                    {
                      participantId: row.memberId,
                      start: row.assignedAt,
                      end: row.unassignedAt,
                    },
                  ]
                : [],
            );

        return [
          [
            id,
            {
              analysis: analyzeEventKillPresence({
                window,
                participantIds: [...members],
                intervals,
              }),
              isFirst: evidence?.isFirst ?? false,
              confirmations: evidence?.confirmations,
              peaks: evidence?.peaks,
              count: members.size,
            },
          ] as const,
        ];
      }),
    );
  });

  const recalculateEventPointsWithCurrentRules = Effect.fn(
    "events.points.recalculate",
  )(function* (eventId: string, scope: Scope) {
    const event = yield* repository.findEvent(eventId);

    if (!event) return yield* new ResourceNotFoundError("Event not found");

    const originalRules = scope.correct ? yield* scope.correct : undefined;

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

    const selected = killPoints.filter((point) => {
      const end = getEffectiveWindowEndAt(
        point.kill.killedAt,
        point.kill.maxSpawnTimeAtKill,
      ).getTime();

      return (
        (!scope.killId || scope.killId === point.killId) &&
        (!scope.heroId || point.kill.heroNpc.id === scope.heroId) &&
        (!scope.from || end >= Date.parse(scope.from)) &&
        (!scope.to || end < Date.parse(scope.to))
      );
    });

    const selectedIds = new Set(selected.map((point) => point.id));

    const affectedNames = new Set(
      selected.map((point) => point.kill.heroNpc.npcName),
    );

    const byKill = yield* loadPresence(eventId, selected);
    const changeMap = new Map<number, Changes[number]>();

    const fingerprint = new Bun.CryptoHasher("sha256").update(
      JSON.stringify([eventId, scope.heroId, scope.from, scope.to]),
    );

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

    const { configs, revisions } = prepareRevisions(
      eventId,
      event,
      selected,
      originalRules,
      fingerprint,
    );

    const scoreKillPoint = (killPoint: (typeof killPoints)[number]) => {
      const { kill, memberId } = killPoint;
      const snapshot = byKill.get(killPoint.killId);

      const config = configs.get(kill.heroNpc.id);

      if (!snapshot || !config) throw new Error("Missing scoring window");
      const context = getPresenceScoringContext(snapshot.analysis, memberId);
      const { trackingDurationSeconds, trackingDurationPercentage } = context;

      const { totalPoints, basePoints, appliedBonuses } = scoreTarget(
        calculateMemberPoints,
        { ...config, fixed: snapshot.isFirst ? config.fixed : null },
        {
          ...context,
          eligible: true,
          assignedMembersCount: snapshot.count,
          maxRespawnTime: kill.maxSpawnTimeAtKill,
          timeOnMapSeconds: killPoint.timeOnMapSeconds,
          afkPercentage: killPoint.afkPercentage,
          wasPresent: killPoint.wasPresent,
          evidence: snapshot.confirmations?.[memberId],
          concurrentMaps: snapshot.peaks?.[memberId]?.[0],
          concurrentCharacters: snapshot.peaks?.[memberId]?.[1],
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
      if (!affectedNames.has(killPoint.kill.heroNpc.npcName)) continue;

      const update = selectedIds.has(killPoint.id)
        ? scoreKillPoint(killPoint)
        : null;

      if (update) {
        killPointUpdates.push(update);
        fingerprint.update(
          JSON.stringify([
            killPoint.id,
            killPoint.points,
            killPoint.confirmedAt,
            update,
          ]),
        );

        if (isKillPointCountedInRanking(killPoint)) {
          const change = changeMap.get(killPoint.memberId) ?? {
            memberId: killPoint.memberId,
            before: 0,
            after: 0,
          };

          change.before = roundPoints(change.before + killPoint.points);
          change.after = roundPoints(change.after + update.points);
          changeMap.set(killPoint.memberId, change);
        }
      }

      const effective = update ?? killPoint;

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

      ranking.totalPoints = roundPoints(ranking.totalPoints + effective.points);

      if (killPoint.kill.outcome === "KILL") ranking.totalKills += 1;
      ranking.totalTimeSeconds +=
        getTrackingDurationSecondsForRanking(effective);

      if (killPoint.kill.outcome === "KILL")
        ranking.afkSum += killPoint.afkPercentage;
      ranking.hasManualAdjustment ||= killPoint.manualAdjustmentPoints !== 0;
      rankingMap.set(key, ranking);
    }

    const planRankingChanges = () => {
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
          totalPoints: roundPoints(
            ranking.totalPoints + manualAdjustmentPoints,
          ),
          manualAdjustmentPoints,
          totalKills: ranking.totalKills,
          totalTimeSeconds: ranking.totalTimeSeconds,
          avgAfkPercentage:
            ranking.totalKills === 0
              ? 0
              : Math.round((ranking.afkSum / ranking.totalKills) * 100) / 100,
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
        if (
          !affectedNames.has(existingRanking.heroNpcName) ||
          rankingMap.has(rankingKey)
        ) {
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

      return rankingChanges;
    };

    const previewId = fingerprint.digest("hex");

    if (scope.previewId && scope.previewId !== previewId)
      return yield* new ResourceConflictError({
        code: "EVENT_PREVIEW_OUTDATED",
      });

    if (!scope.preview)
      yield* repository.applyRecalculation(
        killPointUpdates,
        planRankingChanges(),
        revisions,
      );

    return { previewId, changes: [...changeMap.values()] };
  });

  return (eventId: string, scope: Scope = {}) =>
    repository
      .withEventLock(
        eventId,
        recalculateEventPointsWithCurrentRules(eventId, scope),
      )
      .pipe(
        Effect.tap(() =>
          scope.preview ? Effect.void : emitRankingUpdateByEventId(eventId),
        ),
      );
};
