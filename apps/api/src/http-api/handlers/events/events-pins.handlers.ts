import { filterHeroesByLevel } from "@lootlog/domain/event-hero-visibility";
import { getEffectiveCapabilities } from "@lootlog/domain/access-policy";
import { PinnedEventResponse } from "#src/events/pins/pinned-event-response.schema";
import { encodeUnknownResponse } from "#src/shared/schema/encode-response";
import { Effect } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import {
  type AuthorizedEventCaller,
  eventRequirements,
} from "./events-authorization.js";
import type {
  EventEndpointBuilders,
  EventEndpointHandlers,
} from "./events-endpoint.js";

const { read } = eventRequirements;

const visiblePin =
  (caller: AuthorizedEventCaller) => (value: typeof PinnedEventResponse.Type) =>
    encodeUnknownResponse(PinnedEventResponse, {
      ...value,
      event: {
        ...value.event,
        heroNpcs: filterHeroesByLevel(
          [...value.event.heroNpcs],
          caller.roles,
          getEffectiveCapabilities(caller.accessPolicy),
        ),
      },
    });

export const eventPinHandlers = (
  { authorized, event }: EventEndpointBuilders,
  operations: Pick<EventDataOperations, "pins">,
) =>
  ({
    listPinnedEvents: ({ params }) =>
      authorized("listPinnedEvents", read, params.guildId, (caller) =>
        operations.pins
          .listPinnedEvents(caller.userId, caller.guild)
          .pipe(Effect.map((values) => values.map(visiblePin(caller)))),
      ),
    pinEvent: ({ params }) =>
      event("pinEvent", read, params, (caller, eventId) =>
        operations.pins
          .pinEvent(caller.userId, caller.guild, eventId)
          .pipe(Effect.map(visiblePin(caller))),
      ),
    unpinEvent: ({ params }) =>
      event("unpinEvent", read, params, (caller, eventId) =>
        operations.pins
          .unpinEvent(caller.userId, caller.guild, eventId)
          .pipe(Effect.asVoid),
      ),
  }) satisfies EventEndpointHandlers;
