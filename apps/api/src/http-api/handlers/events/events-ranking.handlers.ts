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

const { read, write, points } = eventRequirements;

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
            .getPendingParticipationConfirmations(caller.guild, eventId, caller)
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
            caller,
            payload,
          ),
      ),
    confirmParticipationForKill: ({ params }) =>
      event("confirmParticipationForKill", write, params, (caller, eventId) =>
        operations.ranking.confirmParticipationForKill(
          caller.guild,
          eventId,
          params.killId,
          caller,
        ),
      ),
    listEventRanking: ({ params, query }) =>
      event("listEventRanking", read, params, (caller, eventId) =>
        operations.ranking
          .getRanking(
            caller.guild,
            eventId,
            [...caller.roles],
            caller.accessPolicy,
            query,
          )
          .pipe(encodeEvent(EventRankingResponse)),
      ),
    updateRankingPoints: ({ params, payload }) =>
      event("updateRankingPoints", points, params, (caller, eventId) =>
        operations.ranking
          .updateRankingPoints(
            caller.guild,
            eventId,
            params.rankingId,
            payload,
            caller,
          )
          .pipe(Effect.asVoid),
      ),
    listEventHeroTimers: ({ params }) =>
      event("listEventHeroTimers", read, params, (caller, eventId) =>
        operations.ranking
          .getEventHeroTimers(
            caller.guild,
            eventId,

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
