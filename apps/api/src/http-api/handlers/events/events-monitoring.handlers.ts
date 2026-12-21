import {
  CoverageGapResponse,
  HeroCoverageGapResponse,
  HeroPresenceStatsResponse,
  HeroRespawnConfigResponse,
  NullableCoverageGapResponse,
} from "#src/events/monitoring/event-monitoring-response.schema";
import { Effect } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import { eventRequirements } from "./events-authorization.js";
import {
  encodeEvent,
  encodeEventList,
  type EventEndpointBuilders,
  type EventEndpointHandlers,
} from "./events-endpoint.js";

const { read, manage } = eventRequirements;

export const eventMonitoringHandlers = (
  { event }: EventEndpointBuilders,
  { monitoring }: Pick<EventDataOperations, "monitoring">,
) =>
  ({
    getHeroCoverageGaps: ({ params }) =>
      event("getHeroCoverageGaps", read, params, (caller, eventId) =>
        monitoring
          .getHeroCoverageGaps(caller, eventId, params.heroId)
          .pipe(encodeEventList(HeroCoverageGapResponse)),
      ),
    getMapCoverageGaps: ({ params }) =>
      event("getMapCoverageGaps", read, params, (caller, eventId) =>
        monitoring
          .getMapCoverageGaps(caller, eventId, params.mapId)
          .pipe(encodeEventList(CoverageGapResponse)),
      ),
    getActiveGapForMap: ({ params }) =>
      event("getActiveGapForMap", read, params, (caller, eventId) =>
        monitoring
          .getActiveGapForMap(caller, eventId, params.mapId)
          .pipe(encodeEvent(NullableCoverageGapResponse)),
      ),
    getActiveGapsForHero: ({ params }) =>
      event("getActiveGapsForHero", read, params, (caller, eventId) =>
        monitoring
          .getActiveGapsForHero(caller, eventId, params.heroId)
          .pipe(encodeEventList(CoverageGapResponse)),
      ),
    getHeroPresenceStats: ({ params }) =>
      event("getHeroPresenceStats", read, params, (caller, eventId) =>
        monitoring
          .getHeroPresenceStats(caller, eventId, params.heroId)
          .pipe(encodeEvent(HeroPresenceStatsResponse)),
      ),
    getHeroRespawnConfig: ({ params }) =>
      event("getHeroRespawnConfig", read, params, (caller, eventId) =>
        monitoring
          .getHeroRespawnConfig(caller, eventId, params.heroId)
          .pipe(encodeEvent(HeroRespawnConfigResponse)),
      ),
    closeRespawnWindow: ({ params, payload }) =>
      event("closeRespawnWindow", manage, params, (caller, eventId) =>
        monitoring
          .closeRespawnWindow(
            caller,
            eventId,
            params.heroId,
            payload,
            caller.member.id,
          )
          .pipe(Effect.asVoid),
      ),
    openRespawnWindow: ({ params, payload }) =>
      event("openRespawnWindow", manage, params, (caller, eventId) =>
        monitoring
          .openRespawnWindow(
            caller,
            eventId,
            params.heroId,
            payload,
            caller.member.id,
          )
          .pipe(Effect.asVoid),
      ),
  }) satisfies EventEndpointHandlers;
