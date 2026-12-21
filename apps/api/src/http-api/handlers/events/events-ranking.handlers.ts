import {
  EventRankingResponse,
  EventTimersResponse,
  PendingParticipationConfirmationsResponse,
} from "#src/events/catalog/event-response.schema";
import { EventHeroStatsResponse } from "#src/events/kills/event-kill-response.schema";
import { Effect } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import { eventRequirements } from "./events-authorization.js";
import {
  encodeEvent,
  encodeEventList,
  type EventEndpointBuilders,
  type EventEndpointHandlers,
} from "./events-endpoint.js";

const { read, write, administer, timers } = eventRequirements;

export const eventRankingHandlers = (
  { event }: EventEndpointBuilders,
  operations: Pick<EventDataOperations, "ranking">,
) =>
  ({
    listPendingParticipationConfirmations: ({ params }) =>
      event(
        "listPendingParticipationConfirmations",
        read,
        params,
        (caller, eventId) =>
          operations.ranking
            .getPendingParticipationConfirmations(
              caller.guild,
              eventId,
              caller.member,
            )
            .pipe(encodeEvent(PendingParticipationConfirmationsResponse)),
      ),
    acknowledgeExpiredParticipationConfirmations: ({ params, payload }) =>
      event(
        "acknowledgeExpiredParticipationConfirmations",
        read,
        params,
        (caller, eventId) =>
          operations.ranking.acknowledgeExpiredParticipationConfirmations(
            caller.guild,
            eventId,
            caller.member,
            payload,
          ),
      ),
    confirmParticipationForKill: ({ params }) =>
      event("confirmParticipationForKill", write, params, (caller, eventId) =>
        operations.ranking.confirmParticipationForKill(
          caller.guild,
          eventId,
          params.killId,
          caller.member,
        ),
      ),
    listEventRanking: ({ params }) =>
      event("listEventRanking", read, params, (caller, eventId) =>
        operations.ranking
          .getRanking(
            caller.guild,
            eventId,
            [...caller.roles],
            caller.accessPolicy,
          )
          .pipe(encodeEvent(EventRankingResponse)),
      ),
    updateRankingPoints: ({ params, payload }) =>
      event("updateRankingPoints", administer, params, (caller, eventId) =>
        operations.ranking
          .updateRankingPoints(
            caller.guild,
            eventId,
            params.rankingId,
            payload,
            caller.userId,
          )
          .pipe(Effect.asVoid),
      ),
    listEventHeroTimers: ({ params, query }) =>
      event("listEventHeroTimers", timers, params, (caller, eventId) =>
        operations.ranking
          .getEventHeroTimers(
            caller.guild,
            eventId,
            query.world,
            [...caller.roles],
            caller.accessPolicy,
          )
          .pipe(encodeEvent(EventTimersResponse)),
      ),
    getEventHeroStats: ({ params }) =>
      event("getEventHeroStats", read, params, (caller, eventId) =>
        operations.ranking
          .getEventHeroStats(
            caller.guild,
            eventId,
            [...caller.roles],
            caller.accessPolicy,
          )
          .pipe(encodeEventList(EventHeroStatsResponse)),
      ),
  }) satisfies EventEndpointHandlers;
