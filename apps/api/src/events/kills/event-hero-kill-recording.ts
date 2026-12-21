import { mapMembership } from "../monitoring/event-map-membership.js";
import { ResourceConflictError } from "@lootlog/protocol/http/errors";
import { Clock, Effect } from "effect";
import type {
  eventHeroNpcTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { withEventAdapterSpan } from "#src/events/event-adapter";

import type { EventPoints } from "#src/events/kills/event-points.service";
import type { EventReadCache } from "#src/events/catalog/event-read-cache.service";
import type { EventPresenceTracking } from "#src/events/monitoring/event-presence-tracking";
import type { EventSummary } from "#src/events/monitoring/event-summary.service";
import type { KillTimerData } from "#src/events/respawn/kill-timer-data";
import { getEventHeroKillWindowKey } from "#src/events/kills/event-hero-kill-job";
import {
  getEffectiveWindowEndAt,
  getTrackingWindowStartTime,
} from "#src/events/monitoring/tracking-window";
import type { EventKillPoints } from "#src/events/kills/event-kill-points";
import type { EventKillStore } from "#src/events/kills/event-kill.repository";

type Event = typeof eventTable.$inferSelect;

type EventHeroNpc = typeof eventHeroNpcTable.$inferSelect;

function scoringBounds(
  window:
    | Pick<KillTimerData, "minSpawnTime" | "maxSpawnTime">
    | undefined
    | null,
  timer: Pick<KillTimerData, "previousMinSpawnTime" | "previousMaxSpawnTime">,
  killedAt: Date,
  startsAt: Date | null,
) {
  const minimum =
    window?.minSpawnTime ?? timer.previousMinSpawnTime ?? killedAt;

  const maximum =
    window?.maxSpawnTime ?? timer.previousMaxSpawnTime ?? killedAt;

  if (startsAt && maximum < startsAt)
    return { minSpawnTimeAtKill: killedAt, maxSpawnTimeAtKill: killedAt };

  return {
    minSpawnTimeAtKill: startsAt && minimum < startsAt ? startsAt : minimum,
    maxSpawnTimeAtKill: maximum,
  };
}

export const makeEventHeroKillRecording = (
  repository: Pick<EventKillStore, "recordKill" | "settleWindow" | "detection">,
  signalSettlement: Effect.Effect<void>,
  eventReadCache: EventReadCache,
  pointsService: Pick<EventPoints, "updateRankingAfterKill">,
  killPoints: EventKillPoints,
  trackingService: Pick<
    EventPresenceTracking,
    "closeAllGapsForHero" | "openUnassignedGap"
  >,
  summaryService: EventSummary,
) => {
  const logContext = Effect.annotateLogs({ context: "EventKills" });

  const recordHeroKill = Effect.fn("events.kills.record")(function* (
    guildId: string,
    eventHero: EventHeroNpc,
    event: Event,
    timerData: Omit<KillTimerData, "memberId"> & {
      readonly memberId: number | null;
    },
    isManualClose = false,
    settlement?: {
      outcome?: "KILL" | "EFFORT";
      windowId?: string;
      killedAt?: Date;
      resolvedBy?: number;
      reason?: string;
      afterCommit?: (effect: Effect.Effect<void>) => void;
    },
  ) {
    const killedAt =
      settlement?.killedAt ??
      timerData.killedAt ??
      new Date(yield* Clock.currentTimeMillis);

    const outcome = settlement?.outcome ?? "KILL";
    const automatic = !isManualClose && outcome === "KILL";
    const sourceKey = getEventHeroKillWindowKey(timerData);

    const publication = {
      eventId: event.id,
      heroId: eventHero.id,
      heroNpcLvl: eventHero.npcLvl,
      world: event.world,
      automatic: !isManualClose,
    };

    const result = yield* repository.settleWindow(
      {
        ...settlement,
        guildId,
        publication,
        next:
          !isManualClose && timerData.memberId !== null
            ? {
                actorMemberId: timerData.memberId,
                minSpawnTime: timerData.minSpawnTime,
                maxSpawnTime: timerData.maxSpawnTime,
              }
            : undefined,
        heroNpcId: eventHero.id,
        isManualClose,
        killedAt,
        outcome,
        eventId: event.id,
      },
      (window, first, revision, maps) =>
        Effect.gen(function* () {
          const { minSpawnTimeAtKill, maxSpawnTimeAtKill } = scoringBounds(
            window,
            timerData,
            killedAt,
            event.startsAt,
          );

          const effectiveKilledAt = getEffectiveWindowEndAt(
            killedAt,
            maxSpawnTimeAtKill,
          );

          const trackingWindow = {
            killedAt: effectiveKilledAt,
            minSpawnTimeAtKill,
          };

          const trackingWindowStartTime =
            getTrackingWindowStartTime(trackingWindow);

          const membership = mapMembership(
            maps,
            trackingWindowStartTime,
            effectiveKilledAt,
          );

          const heroMaps = membership.maps;
          const heroMapIds = heroMaps.map((m) => m.id);

          const logs = membership.observations(
            yield* summaryService.findPresenceLogs(
              heroMapIds,
              trackingWindowStartTime,
              effectiveKilledAt,
            ),
          );

          const reviewed = window?.outcome === "REVIEW";

          const detection = automatic
            ? yield* repository.detection(
                guildId,
                event.world,
                eventHero.npcName,
                killedAt,
                trackingWindowStartTime,
                effectiveKilledAt,
              )
            : undefined;

          const kill = yield* repository.recordKill(
            {
              heroNpcId: eventHero.id,
              killedAt,
              minSpawnTimeAtKill,
              maxSpawnTimeAtKill,
              timerCreatedById: timerData.memberId,
              isManualClose,
              scoringRevisionId: revision.id,
              windowKey: isManualClose && window ? window.id : sourceKey,
              rollover: reviewed ? "KEEP" : revision.config.rollover,
              outcome,
              reconfirmBy: new Date(
                killedAt.getTime() +
                  (event.participationConfirmationMinutes || 5) * 60000,
              ),
              mapIds: heroMapIds,
              assignmentOverlapStart: trackingWindowStartTime,
            },
            (assignments, killId) =>
              killPoints.buildKillPoints({
                event,
                heroMaps,
                logs,
                isFirst: first,
                config: revision.config,
                auto: automatic,
                npcId: eventHero.npcId,
                detection,
                killedAt,
                effectiveKilledAt,
                minSpawnTimeAtKill,
                maxSpawnTimeAtKill,
                trackingWindowStartTime,
              })(membership.assignments(assignments), killId),
          );

          if (kill === null) {
            yield* Effect.logDebug({
              message:
                "Skipping duplicate event hero kill - window already recorded",
              guildId,
              heroId: eventHero.id,
              eventId: event.id,
            }).pipe(logContext);

            return null;
          }

          if (kill.points.length > 0) {
            yield* pointsService.updateRankingAfterKill(event.id, kill.points);
          }

          if (!reviewed)
            yield* trackingService.closeAllGapsForHero(eventHero.id);
          yield* summaryService.createWindowSummary(
            eventHero.id,
            kill.kill.id,
            trackingWindowStartTime,
            effectiveKilledAt,
            minSpawnTimeAtKill,
            maxSpawnTimeAtKill,
            isManualClose,
            {
              maps: heroMaps,
              logs,
              assignedMode: revision.config.guardMode === "ASSIGNED",
            },
          );

          if (
            !isManualClose &&
            revision.config.rollover === "CLEAR" &&
            eventHero.guardMode !== "AUTOMATIC" &&
            timerData.minSpawnTime > killedAt
          ) {
            yield* Effect.forEach(
              maps.filter((map) => !map.retiredAt),
              (map) =>
                trackingService.openUnassignedGap(
                  map.id,
                  eventHero.id,
                  killedAt,
                ),
              { concurrency: "unbounded", discard: true },
            );
            yield* Effect.logDebug({
              message: "Opened UNASSIGNED gaps for new respawn window",
              heroId: eventHero.id,
              mapsCount: heroMaps.length,
            }).pipe(logContext);
          }

          return kill;
        }),
    );

    if (isManualClose && !result)
      return yield* new ResourceConflictError({ code: "EVENT_WINDOW_CHANGED" });

    if (settlement?.afterCommit) settlement.afterCommit(signalSettlement);
    else {
      yield* eventReadCache
        .invalidateEvent(guildId, event.id)
        .pipe(withEventAdapterSpan("redis.eventReadCache.invalidate"));
      yield* signalSettlement;
    }

    return result?.kill;
  });

  return recordHeroKill;
};

export type RecordHeroKill = ReturnType<typeof makeEventHeroKillRecording>;
