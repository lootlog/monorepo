import {
  CoverageGapResponse,
  HeroCoverageGapResponse,
  HeroPresenceStatsResponse,
  HeroRespawnConfigResponse,
  NullableCoverageGapResponse,
} from "#src/events/monitoring/event-monitoring-response.schema";
import { Effect } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import { Capability } from "@lootlog/schema/permissions";
import { canViewEventHero } from "@lootlog/domain/event-hero-visibility";
import { getEffectiveCapabilities } from "@lootlog/domain/access-policy";
import {
  EventsAccessDenied,
  eventRequirements,
} from "./events-authorization.js";
import {
  encodeEvent,
  encodeEventList,
  type EventEndpointBuilders,
  type EventEndpointHandlers,
} from "./events-endpoint.js";

const { read, windows, settle } = eventRequirements;

export const eventMonitoringHandlers = (
  { event }: EventEndpointBuilders,
  { monitoring }: Pick<EventDataOperations, "monitoring">,
) =>
  ({
    listEventMapVisits: ({ params }) =>
      event("listEventMapVisits", read, params, (caller, eventId) =>
        caller.accessPolicy.allows(Capability.LOOTLOG_ONLINE_PLAYERS_READ) &&
        caller.accessPolicy.allows(Capability.LOOTLOG_PRESENCE_LOCATION_READ)
          ? monitoring.listMapVisits(caller, eventId)
          : Effect.fail(
              new EventsAccessDenied({
                status: 403,
                code: "INSUFFICIENT_PERMISSIONS",
              }),
            ),
      ),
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
    resetRespawnWindow: ({ params, payload }) =>
      event("resetRespawnWindow", windows, params, (caller, eventId) =>
        monitoring
          .resetRespawnWindow(
            caller,
            eventId,
            params.heroId,
            payload,
            caller.member.id,
          )
          .pipe(Effect.asVoid),
      ),
    closeRespawnWindow: ({ params, payload }) =>
      event("closeRespawnWindow", settle, params, (caller, eventId) =>
        (payload.createNewWindow &&
          !caller.accessPolicy.allowsAny(windows.capabilities)) ||
        (payload.updateSharedTimer &&
          !caller.accessPolicy.allows(Capability.LOOTLOG_TIMERS_DELETE))
          ? Effect.fail(
              new EventsAccessDenied({
                status: 403,
                code: "INSUFFICIENT_PERMISSIONS",
              }),
            )
          : monitoring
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
      event("openRespawnWindow", windows, params, (caller, eventId) =>
        payload.updateSharedTimer &&
        (!caller.accessPolicy.allows(Capability.LOOTLOG_TIMERS_WRITE) ||
          !caller.accessPolicy.allows(Capability.LOOTLOG_TIMERS_RESET))
          ? Effect.fail(
              new EventsAccessDenied({
                status: 403,
                code: "INSUFFICIENT_PERMISSIONS",
              }),
            )
          : monitoring
              .openRespawnWindow(
                caller.guild,
                eventId,
                params.heroId,
                payload,
                caller.member.id,
                (hero) =>
                  canViewEventHero(
                    hero,
                    caller.roles,
                    getEffectiveCapabilities(caller.accessPolicy),
                  ),
              )
              .pipe(Effect.asVoid),
      ),
  }) satisfies EventEndpointHandlers;
