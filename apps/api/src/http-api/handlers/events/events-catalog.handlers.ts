import {
  EventMutationResponse,
  EventOverviewResponse,
  EventsListResponse,
} from "#src/events/catalog/event-response.schema";
import type { EventDataOperations } from "#src/events/events.data-layer";
import { eventRequirements } from "./events-authorization.js";
import {
  encodeEvent,
  type EventEndpointBuilders,
  type EventEndpointHandlers,
} from "./events-endpoint.js";

const { read, manage, administer } = eventRequirements;

export const eventCatalogHandlers = (
  { authorized, event }: EventEndpointBuilders,
  operations: Pick<EventDataOperations, "catalog">,
) =>
  ({
    listEvents: ({ params, query }) =>
      authorized("listEvents", read, params.guildId, (caller) =>
        operations.catalog
          .getEvents(
            caller.guild,
            caller.accessPolicy,
            query.world,
            query.activeOnly,
            [...caller.roles],
          )
          .pipe(encodeEvent(EventsListResponse)),
      ),
    createEvent: ({ params, payload }) =>
      authorized("createEvent", manage, params.guildId, (caller) =>
        operations.catalog
          .createEvent(payload, caller.guild)
          .pipe(encodeEvent(EventMutationResponse)),
      ),
    showEvent: ({ params }) =>
      event("showEvent", read, params, (caller, eventId) =>
        operations.catalog
          .getEvent(
            caller.guild,
            eventId,
            [...caller.roles],
            caller.accessPolicy,
          )
          .pipe(encodeEvent(EventOverviewResponse)),
      ),
    deleteEvent: ({ params }) =>
      event("deleteEvent", administer, params, (caller, eventId) =>
        operations.catalog.deleteEvent(
          caller.guild,
          eventId,
          [...caller.roles],
          caller.accessPolicy,
        ),
      ),
    updateEvent: ({ params, payload }) =>
      event("updateEvent", manage, params, (caller, eventId) =>
        operations.catalog
          .updateEvent(
            caller.guild,
            eventId,
            payload,
            [...caller.roles],
            caller.accessPolicy,
          )
          .pipe(encodeEvent(EventMutationResponse)),
      ),
    showEventWrapped: ({ params }) =>
      event("showEventWrapped", read, params, (caller, eventId) =>
        operations.catalog.getWrapped(
          caller.guild,
          eventId,
          [...caller.roles],
          caller.accessPolicy,
        ),
      ),
    listEventMaps: ({ params }) =>
      event("listEventMaps", read, params, (caller, eventId) =>
        operations.catalog.getEventMaps(
          caller.guild,
          eventId,
          [...caller.roles],
          caller.accessPolicy,
        ),
      ),
    recalculateEventPoints: ({ params }) =>
      event("recalculateEventPoints", manage, params, (caller, eventId) =>
        operations.catalog.recalculatePoints(caller.guild, eventId),
      ),
  }) satisfies EventEndpointHandlers;
