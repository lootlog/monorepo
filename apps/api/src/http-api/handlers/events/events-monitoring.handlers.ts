import {
  CoverageGapResponse,
  HeroCoverageGapResponse,
  HeroPresenceStatsResponse,
  HeroRespawnConfigResponse,
  NullableCoverageGapResponse,
} from "#src/events/monitoring/event-monitoring-response.schema";
import { encodeUnknownResponse } from "#src/shared/schema/encode-response";
import { Effect } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import { eventRequirements } from "./events-authorization.js";
import {
  stringParameter,
  type EventEndpointBuilders,
  type EventEndpointHandlers,
} from "./events-endpoint.js";

const { read, manage } = eventRequirements;

export const eventMonitoringHandlers = (
  { event }: EventEndpointBuilders,
  operations: Pick<EventDataOperations, "monitoring">,
) =>
  ({
    getHeroCoverageGaps: ({ params }) =>
      event("getHeroCoverageGaps", read, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.monitoring
            .getHeroCoverageGaps(
              caller.guild,
              eventId,
              heroId,
              [...caller.roles],
              caller.accessPolicy,
            )
            .pipe(
              Effect.map((values) =>
                values.map((value) =>
                  encodeUnknownResponse(HeroCoverageGapResponse, value),
                ),
              ),
            ),
        ),
      ),
    getMapCoverageGaps: ({ params }) =>
      event("getMapCoverageGaps", read, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.mapId, "mapId"), (mapId) =>
          operations.monitoring
            .getMapCoverageGaps(
              caller.guild,
              eventId,
              mapId,
              [...caller.roles],
              caller.accessPolicy,
            )
            .pipe(
              Effect.map((values) =>
                values.map((value) =>
                  encodeUnknownResponse(CoverageGapResponse, value),
                ),
              ),
            ),
        ),
      ),
    getActiveGapForMap: ({ params }) =>
      event("getActiveGapForMap", read, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.mapId, "mapId"), (mapId) =>
          operations.monitoring
            .getActiveGapForMap(
              caller.guild,
              eventId,
              mapId,
              [...caller.roles],
              caller.accessPolicy,
            )
            .pipe(
              Effect.map((value) =>
                encodeUnknownResponse(NullableCoverageGapResponse, value),
              ),
            ),
        ),
      ),
    getActiveGapsForHero: ({ params }) =>
      event("getActiveGapsForHero", read, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.monitoring
            .getActiveGapsForHero(
              caller.guild,
              eventId,
              heroId,
              [...caller.roles],
              caller.accessPolicy,
            )
            .pipe(
              Effect.map((values) =>
                values.map((value) =>
                  encodeUnknownResponse(CoverageGapResponse, value),
                ),
              ),
            ),
        ),
      ),
    getHeroPresenceStats: ({ params }) =>
      event("getHeroPresenceStats", read, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.monitoring
            .getHeroPresenceStats(
              caller.guild,
              eventId,
              heroId,
              [...caller.roles],
              caller.accessPolicy,
            )
            .pipe(
              Effect.map((value) =>
                encodeUnknownResponse(HeroPresenceStatsResponse, value),
              ),
            ),
        ),
      ),
    getHeroRespawnConfig: ({ params }) =>
      event("getHeroRespawnConfig", read, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.monitoring
            .getHeroRespawnConfig(
              caller.guild,
              eventId,
              heroId,
              [...caller.roles],
              caller.accessPolicy,
            )
            .pipe(
              Effect.map((value) =>
                encodeUnknownResponse(HeroRespawnConfigResponse, value),
              ),
            ),
        ),
      ),
    closeRespawnWindow: ({ params, payload }) =>
      event("closeRespawnWindow", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.monitoring.closeRespawnWindow(
            caller.guild,
            eventId,
            heroId,
            payload,
            caller.member.id,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    openRespawnWindow: ({ params, payload }) =>
      event("openRespawnWindow", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.monitoring.openRespawnWindow(
            caller.guild,
            eventId,
            heroId,
            payload,
            caller.member.id,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
  }) satisfies EventEndpointHandlers;
