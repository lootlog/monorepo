import {
  getTrackingDurationSecondsForRanking,
  isKillPointCountedInRanking,
} from "#src/events/kills/event-ranking-policy";
import type { eventKillPointTable } from "#src/database/drizzle/event.schema";
import { Clock, Effect } from "effect";
import type { EventEmitter } from "#src/events/event-emitter";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import type { EventReadCache } from "#src/events/catalog/event-read-cache.service";
import { calculateMemberPoints } from "#src/events/kills/event-member-points";
import { presenceTotals } from "./event-presence-intervals.js";
import { makeEventPointsRecalculator } from "#src/events/kills/event-score-replay";
import type { EventPointsStore } from "#src/events/kills/event-points.repository";

type EventKillPoint = typeof eventKillPointTable.$inferSelect;

export const makeEventPoints = (
  repository: EventPointsStore,
  eventEmitter: EventEmitter,
  eventReadCache: EventReadCache,
) => {
  const getMembersPresenceStatsPerMap = Effect.fn(
    "events.points.memberPresence",
  )(function* (
    mapIds: string[],
    memberIds: number[],
    since?: Date,
    until?: Date,
  ) {
    const end = until ?? new Date(yield* Clock.currentTimeMillis);

    const logs = yield* repository.findPresenceLogs(
      mapIds,
      memberIds,
      end,
      since,
    );

    const groups = Map.groupBy(logs, (row) => row.memberId + ":" + row.mapId);

    return [...groups.values()].flatMap((rows) => {
      const first = rows[0];

      if (!first) return [];
      const totals = presenceTotals(rows, since, end);

      return [
        {
          memberId: first.memberId,
          mapId: first.mapId,
          presenceTimeSeconds: totals.timeSeconds,
          afkTimeSeconds: totals.afkSeconds,
        },
      ];
    });
  });

  const recalculateEventPointsWithCurrentRules = makeEventPointsRecalculator(
    repository,
    emitRankingUpdateByEventId,
  );

  function recalculateEventPoints(
    eventId: string,
    _newBasePoints: number,
    scope?: Parameters<typeof recalculateEventPointsWithCurrentRules>[1],
  ) {
    return recalculateEventPointsWithCurrentRules(eventId, scope);
  }

  function updateRankingAfterKill(
    eventId: string,
    killPoints: EventKillPoint[],
  ) {
    const rankableKillPoints = killPoints.filter((killPoint) =>
      isKillPointCountedInRanking({
        confirmationDeadlineAt: killPoint.confirmationDeadlineAt,
        confirmedAt: killPoint.confirmedAt,
      }),
    );

    if (rankableKillPoints.length === 0) {
      return Effect.void;
    }

    return Effect.forEach(
      Map.groupBy(rankableKillPoints, ({ killId }) => killId),
      ([killId, points]) =>
        repository.addKillToRankings(
          eventId,
          killId,
          points.map((killPoint) => ({
            memberId: killPoint.memberId,
            points: killPoint.points,
            trackingSeconds: getTrackingDurationSecondsForRanking({
              trackingDurationSeconds: killPoint.trackingDurationSeconds,
            }),
            afkPercentage: killPoint.afkPercentage,
            pointsModified: killPoint.manualAdjustmentPoints !== 0,
          })),
        ),
      { discard: true },
    ).pipe(Effect.withSpan("events.points.updateRankingAfterKill"));
  }

  function emitRankingUpdateByEventId(eventId: string) {
    return Effect.gen(function* () {
      const event = yield* repository.findEvent(eventId);

      if (!event) {
        return;
      }

      yield* Effect.all(
        [
          eventReadCache.invalidateEvent(event.guildId, event.id),
          eventEmitter.emit(RabbitRoutingKey.EVENT_RANKING_UPDATE, {
            guildId: event.guildId,
            eventId: event.id,
          }),
        ],
        { concurrency: "unbounded", discard: true },
      );
    }).pipe(Effect.withSpan("events.points.publishRanking"));
  }

  return {
    calculateMemberPoints,
    getMembersPresenceStatsPerMap,
    recalculateEventPoints,
    updateRankingAfterKill,
  };
};

export type EventPoints = ReturnType<typeof makeEventPoints>;
