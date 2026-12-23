import { evidenceSchema } from "../kills/event-attendance.js";
import { type JsonObject, isJsonObject } from "#src/database/json";
import { Effect, Schema } from "effect";
import {
  normalizeEventScoringMode,
  normalizeEventScoringRules,
} from "@lootlog/domain/scoring-normalization";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { resolveEventWindowStart } from "#src/events/respawn/resolve-event-window-start";
import {
  clipIntervalToWindow,
  getTrackingWindowDurationSeconds,
  getTrackingWindowStartTime,
  getEffectiveWindowEndAt,
} from "#src/events/monitoring/tracking-window";
import { isKillPointCountedInRanking } from "#src/events/kills/event-ranking-policy";
import type { EventPoints } from "#src/events/kills/event-points.service";
import type { EventKillHistoryStore } from "#src/events/history/event-kill-history.repository";

export const makeEventKillHistoryProjection = (
  repository: EventKillHistoryStore,
  pointsService: Pick<EventPoints, "getMembersPresenceStatsPerMap">,
) => {
  const getKillDetail = Effect.fnUntraced(function* (
    heroId: string,
    killId: string,
    canReadEvidence: (memberId: number) => boolean,
  ) {
    const kill = yield* repository.findKillDetail(heroId, killId);

    if (!kill) {
      return yield* new ResourceNotFoundError("Kill not found");
    }

    const effectiveKilledAt = getEffectiveWindowEndAt(
      kill.killedAt,
      kill.maxSpawnTimeAtKill,
    );

    const [heroMaps, windowStartByKillId] = yield* Effect.all(
      [repository.findMaps(heroId), getEffectiveWindowStartByKillId([kill])],
      { concurrency: "unbounded" },
    );

    const overlapWindowStartTime =
      windowStartByKillId.get(kill.id) ??
      getTrackingWindowStartTime({
        killedAt: effectiveKilledAt,
        minSpawnTimeAtKill: kill.minSpawnTimeAtKill,
      });

    const mapIdToName = new Map(heroMaps.map((map) => [map.id, map.mapName]));
    const mapIds = heroMaps.map((m) => m.id);

    const memberIds = [
      ...new Set(kill.points.map((point) => point.memberId)),
    ].filter(canReadEvidence);

    const trackingWindowStartTime = getTrackingWindowStartTime({
      killedAt: effectiveKilledAt,
      minSpawnTimeAtKill: kill.minSpawnTimeAtKill,
    });

    const normalizedPoints = kill.points.map((point) =>
      normalizeKillPointTracking(
        point,
        effectiveKilledAt,
        kill.minSpawnTimeAtKill,
      ),
    );

    const fallbackMemberIds = [
      ...new Set(
        normalizedPoints
          .filter((point) => {
            const storedMapPresence = point.mapPresenceData;

            return !(storedMapPresence && storedMapPresence.length > 0);
          })
          .map((point) => point.memberId),
      ),
    ];

    const [assignments, fallbackPresenceStats] = yield* Effect.all(
      [
        repository.findAssignments({
          mapIds,
          memberIds,
          killedAt: effectiveKilledAt,
          overlapStart:
            overlapWindowStartTime < trackingWindowStartTime
              ? overlapWindowStartTime
              : trackingWindowStartTime,
        }),
        pointsService.getMembersPresenceStatsPerMap(
          mapIds,
          fallbackMemberIds,
          overlapWindowStartTime,
          effectiveKilledAt,
        ),
      ],
      { concurrency: "unbounded" },
    );

    const assignmentsByMember = Map.groupBy(
      assignments,
      (assignment) => assignment.memberId,
    );

    const fallbackPresenceByMemberMap = new Map<
      string,
      { presenceTimeSeconds: number; afkTimeSeconds: number }
    >();

    for (const stat of fallbackPresenceStats) {
      fallbackPresenceByMemberMap.set(`${stat.memberId}:${stat.mapId}`, {
        presenceTimeSeconds: stat.presenceTimeSeconds,
        afkTimeSeconds: stat.afkTimeSeconds,
      });
    }

    const pointsWithMapData = normalizedPoints.map((point) => {
      const pointAssignments = assignmentsByMember.get(point.memberId) ?? [];
      const storedMapPresence = point.mapPresenceData;

      let presenceByMapId: Map<
        string,
        { presenceTimeSeconds: number; afkTimeSeconds: number }
      >;

      if (storedMapPresence && storedMapPresence.length > 0) {
        presenceByMapId = new Map(
          storedMapPresence.map((s) => [
            s.mapId,
            {
              presenceTimeSeconds: s.presenceTimeSeconds,
              afkTimeSeconds: s.afkTimeSeconds,
            },
          ]),
        );
      } else {
        presenceByMapId = new Map(
          [...new Set(pointAssignments.map((a) => a.mapId))].map((mapId) => [
            mapId,
            fallbackPresenceByMemberMap.get(`${point.memberId}:${mapId}`) ?? {
              presenceTimeSeconds: 0,
              afkTimeSeconds: 0,
            },
          ]),
        );
      }

      const mapData = pointAssignments.map((assignment) => {
        const clippedAssignmentInterval = clipIntervalToWindow({
          start: assignment.assignedAt,
          end: assignment.unassignedAt ?? effectiveKilledAt,
          windowStart: trackingWindowStartTime,
          windowEnd: effectiveKilledAt,
        });

        const assignmentDurationSeconds = clippedAssignmentInterval
          ? Math.round(
              (clippedAssignmentInterval.end.getTime() -
                clippedAssignmentInterval.start.getTime()) /
                1000,
            )
          : 0;

        const presence = presenceByMapId.get(assignment.mapId);

        return {
          mapId: assignment.mapId,
          mapName: mapIdToName.get(assignment.mapId) ?? "",
          assignedAt: assignment.assignedAt.toISOString(),
          unassignedAt: assignment.unassignedAt?.toISOString() ?? null,
          assignmentDurationSeconds,
          presenceTimeSeconds: presence?.presenceTimeSeconds ?? 0,
          afkTimeSeconds: presence?.afkTimeSeconds ?? 0,
        };
      });

      return {
        ...point,
        mapData,
      };
    });

    const respawnDurationSeconds = Math.max(
      0,
      getTrackingWindowDurationSeconds({
        killedAt: effectiveKilledAt,
        minSpawnTimeAtKill: kill.minSpawnTimeAtKill,
      }),
    );

    const resolvedAfterMaxSpawnTimeMs = Math.max(
      0,
      kill.killedAt.getTime() - kill.maxSpawnTimeAtKill.getTime(),
    );

    const windowDurationSeconds = Math.max(
      0,
      getSpawnWindowDurationSeconds(
        kill.minSpawnTimeAtKill,
        kill.maxSpawnTimeAtKill,
      ),
    );

    const {
      verificationDueAt,
      scoringEvidence,
      revision: config,
      ...publicKill
    } = kill;

    const snapshot = isJsonObject(scoringEvidence) ? scoringEvidence : null;

    const evidence = Schema.is(evidenceSchema)(snapshot) ? snapshot : null;

    const intervals = Map.groupBy(
      evidence?.intervals ?? [],
      ([memberId]) => memberId,
    );

    const revision = isJsonObject(config) ? config : snapshot;

    const scoringMode = normalizeEventScoringMode(
      revision?.["scoringMode"] ?? kill.heroNpc.event.scoringMode,
    );

    const scoringRules =
      scoringMode === "ADVANCED"
        ? normalizeEventScoringRules(
            revision?.["scoringRules"] ?? kill.heroNpc.event.scoringRules,
          )
        : null;

    return {
      kill: {
        ...publicKill,
        pendingVerification: !!verificationDueAt,
        points: pointsWithMapData.map((point) => {
          const countsInRanking = isKillPointCountedInRanking(point);

          if (!canReadEvidence(point.memberId))
            return {
              ...point,
              countsInRanking,
              mapData: [],
              basePoints: point.points,
              timeOnMapSeconds: 0,
              afkPercentage: 0,
              wasPresent: false,
              manualAdjustmentPoints: null,
              bonusBreakdown: null,
              trackingDurationPercentage: null,
              trackingDurationSeconds: null,
            };

          if (!evidence) return { ...point, countsInRanking };
          const peak = evidence.peaks?.[point.memberId];

          return {
            ...point,
            countsInRanking,
            guardIntervals: (intervals.get(point.memberId) ?? []).map(
              ([, from, to]) => ({ from, to }),
            ),
            evidence: evidence.confirmations?.[point.memberId] ?? {},
            ...(peak && {
              concurrentMaps: peak[0],
              concurrentCharacters: peak[1],
            }),
          };
        }),
        respawnDurationSeconds,
        windowDurationSeconds,
        resolvedAfterMaxSpawnTimeMs,
      },
      eventConfig: {
        ...payoutTerms(revision, evidence?.isFirst),
        scoringMode,
        scoringRules,
      },
    };
  });

  function getEffectiveWindowStartByKillId(
    kills: Array<{
      id: string;
      killedAt: Date;
      minSpawnTimeAtKill: Date;
    }>,
  ) {
    return Effect.gen(function* () {
      const windowStartByKillId = new Map<string, Date>();

      if (kills.length === 0) {
        return windowStartByKillId;
      }

      const windowSummaries = yield* repository.findWindowSummaries(
        kills.map((kill) => kill.id),
      );

      const windowOpenedAtByKillId = new Map(
        windowSummaries.flatMap((summary) =>
          summary.killId
            ? [[summary.killId, summary.windowOpenedAt] as const]
            : [],
        ),
      );

      for (const kill of kills) {
        windowStartByKillId.set(
          kill.id,
          resolveEventWindowStart({
            killedAt: kill.killedAt,
            minSpawnTimeAtKill: kill.minSpawnTimeAtKill,
            windowOpenedAt: windowOpenedAtByKillId.get(kill.id),
          }),
        );
      }

      return windowStartByKillId;
    });
  }

  const getKillTimelineData = Effect.fnUntraced(function* (
    heroId: string,
    killId: string,
    canReadEvidence: (memberId: number) => boolean,
  ) {
    const kill = yield* repository.findKill(heroId, killId);

    if (!kill) {
      return yield* new ResourceNotFoundError("Kill not found");
    }

    const [summary, maps] = yield* Effect.all(
      [repository.findWindowSummary(killId), repository.findMaps(heroId)],
      { concurrency: "unbounded" },
    );

    const summaryGaps = summary?.gapsTimeline ?? [];

    const scoringWindowStartTime =
      summary?.windowOpenedAt ?? kill.minSpawnTimeAtKill;

    const timelineAssignments = yield* repository.findTimelineAssignments({
      mapIds: maps.map((map) => map.id),
      killedAt: kill.killedAt,
      overlapStart: scoringWindowStartTime,
    });

    const assignmentsByMapId = Map.groupBy(
      timelineAssignments.filter((row) => canReadEvidence(row.memberId)),
      (assignment) => assignment.mapId,
    );

    const results = maps.map((map) => {
      const gapsForMap = summaryGaps.filter((g) => g.mapId === map.id);
      const mapAssignments = assignmentsByMapId.get(map.id) ?? [];

      return {
        mapId: map.id,
        mapName: map.mapName,
        numericMapId: map.mapId,
        assignments: mapAssignments.map((assignment) => ({
          member: {
            id: assignment.memberId,
            name: assignment.member.name,
            avatar: assignment.member.avatar,
            userId: assignment.member.userId,
          },
          assignedAt: assignment.assignedAt.toISOString(),
          unassignedAt: assignment.unassignedAt?.toISOString() ?? null,
        })),
        gaps: gapsForMap.map((g) => ({
          id: `${g.mapId}-${new Date(g.startedAt).getTime()}`,
          gapType: g.gapType,
          startedAt: new Date(g.startedAt).toISOString(),
          endedAt: g.endedAt ? new Date(g.endedAt).toISOString() : null,
          durationSeconds: g.durationSeconds,
        })),
      };
    });

    return results;
  });

  function getSpawnWindowDurationSeconds(
    minSpawnTimeAtKill: Date,
    maxSpawnTimeAtKill: Date,
  ): number {
    return Math.max(
      0,
      Math.floor(
        (maxSpawnTimeAtKill.getTime() - minSpawnTimeAtKill.getTime()) / 1000,
      ),
    );
  }

  return {
    detail: getKillDetail,
    timeline: getKillTimelineData,
  };
};

export function normalizeKillPointTracking<
  T extends {
    trackingDurationSeconds: number | null;
    trackingDurationPercentage: number | null;
  },
>(point: T, killedAt: Date, minSpawnTimeAtKill: Date): T {
  const windowDurationSeconds = getTrackingWindowDurationSeconds({
    killedAt,
    minSpawnTimeAtKill,
  });

  const rawTrackingDurationSeconds = point.trackingDurationSeconds;

  if (
    rawTrackingDurationSeconds === null ||
    rawTrackingDurationSeconds === undefined ||
    !Number.isFinite(rawTrackingDurationSeconds)
  ) {
    return {
      ...point,
      trackingDurationSeconds: null,
      trackingDurationPercentage: null,
    };
  }

  const sanitizedTrackingDurationSeconds = Math.max(
    0,
    Math.round(rawTrackingDurationSeconds),
  );

  const clampedTrackingDurationSeconds = Math.min(
    sanitizedTrackingDurationSeconds,
    windowDurationSeconds,
  );

  const trackingDurationPercentage =
    windowDurationSeconds > 0
      ? Math.min(
          100,
          Math.round(
            (clampedTrackingDurationSeconds / windowDurationSeconds) * 100,
          ),
        )
      : null;

  return {
    ...point,
    trackingDurationSeconds: clampedTrackingDurationSeconds,
    trackingDurationPercentage,
  };
}

const scoringTerms = Schema.Struct({
  fixed: Schema.NullOr(Schema.Finite),
  multiplier: Schema.Finite,
});

function payoutTerms(revision: JsonObject | null, first?: boolean) {
  if (!Schema.is(scoringTerms)(revision))
    return { firstSpawnPoints: null, pointsMultiplier: null };

  return {
    firstSpawnPoints: first ? revision.fixed : null,
    pointsMultiplier: revision.multiplier,
  };
}
