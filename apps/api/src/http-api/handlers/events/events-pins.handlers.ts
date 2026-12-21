import { PinnedEventResponse } from "#src/events/pins/pinned-event-response.schema";
import { Effect } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import { eventRequirements } from "./events-authorization.js";
import {
  encodeEvent,
  encodeEventList,
  type EventEndpointBuilders,
  type EventEndpointHandlers,
} from "./events-endpoint.js";

const { read } = eventRequirements;

export const eventPinHandlers = (
  { authorized, event }: EventEndpointBuilders,
  operations: Pick<EventDataOperations, "pins">,
) =>
  ({
    listPinnedEvents: ({ params }) =>
      authorized("listPinnedEvents", read, params.guildId, (caller) =>
        operations.pins
          .listPinnedEvents(caller.userId, caller.guild)
          .pipe(encodeEventList(PinnedEventResponse)),
      ),
    pinEvent: ({ params }) =>
      event("pinEvent", read, params, (caller, eventId) =>
        operations.pins
          .pinEvent(caller.userId, caller.guild, eventId)
          .pipe(encodeEvent(PinnedEventResponse)),
      ),
    unpinEvent: ({ params }) =>
      event("unpinEvent", read, params, (caller, eventId) =>
        operations.pins
          .unpinEvent(caller.userId, caller.guild, eventId)
          .pipe(Effect.asVoid),
      ),
  }) satisfies EventEndpointHandlers;
