import { KillHistoryResponse } from "#src/events/history/event-kill-history.schema";
import { KillDetailResponse } from "#src/events/kills/event-kill-response.schema";
import { KillTimelineMapResponse } from "#src/events/monitoring/event-monitoring-response.schema";
import { Effect } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import {
  eventRequirements,
  type AuthorizedEventCaller,
} from "./events-authorization.js";
import {
  encodeEvent,
  encodeEventList,
  type EventEndpointBuilders,
  type EventEndpointHandlers,
} from "./events-endpoint.js";

const { read, points } = eventRequirements;

const historyContext = (caller: AuthorizedEventCaller, eventId: string) => ({
  guildId: caller.guild.id,
  viewerId: caller.member.id,
  eventId,
  roles: [...caller.roles],
  accessPolicy: caller.accessPolicy,
});

export const eventKillHandlers = (
  { event }: EventEndpointBuilders,
  operations: Pick<EventDataOperations, "history" | "ranking">,
) =>
  ({
    listEventKillHistory: ({ params, query }) =>
      event("listEventKillHistory", read, params, (caller, eventId) =>
        operations.history
          .list(historyContext(caller, eventId), query)
          .pipe(encodeEvent(KillHistoryResponse)),
      ),
    getEventKillDetail: ({ params }) =>
      event("getEventKillDetail", read, params, (caller, eventId) =>
        operations.history
          .detail(historyContext(caller, eventId), {
            heroId: params.heroId,
            killId: params.killId,
          })
          .pipe(encodeEvent(KillDetailResponse)),
      ),
    updateEventKillPoint: ({ params, payload }) =>
      event("updateEventKillPoint", points, params, (caller, eventId) =>
        operations.ranking
          .updateKillPoint(
            caller.guild,
            eventId,
            params.killId,
            params.killPointId,
            payload,
            caller,
          )
          .pipe(Effect.asVoid),
      ),
    getEventKillTimeline: ({ params }) =>
      event("getEventKillTimeline", read, params, (caller, eventId) =>
        operations.history
          .timeline(historyContext(caller, eventId), {
            heroId: params.heroId,
            killId: params.killId,
          })
          .pipe(encodeEventList(KillTimelineMapResponse)),
      ),
  }) satisfies EventEndpointHandlers;
