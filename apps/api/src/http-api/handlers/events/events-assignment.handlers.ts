import { Effect } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import { eventRequirements } from "./events-authorization.js";
import {
  stringParameter,
  type EventEndpointBuilders,
  type EventEndpointHandlers,
} from "./events-endpoint.js";

const { read, write, manage } = eventRequirements;

export const eventAssignmentHandlers = (
  { event }: EventEndpointBuilders,
  operations: Pick<EventDataOperations, "assignment">,
) =>
  ({
    assignEventMember: ({ params, payload }) =>
      event("assignEventMember", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.mapId, "mapId"), (mapId) =>
          operations.assignment.assignMember(
            caller.guild,
            eventId,
            mapId,
            payload,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    unassignEventMember: ({ params, query }) =>
      event("unassignEventMember", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.mapId, "mapId"), (mapId) =>
          operations.assignment.unassignMember(
            caller.guild,
            eventId,
            mapId,
            query.memberId,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    selfAssignEventMember: ({ params }) =>
      event("selfAssignEventMember", write, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.mapId, "mapId"), (mapId) =>
          operations.assignment.selfAssignMember(
            caller.guild,
            eventId,
            mapId,
            caller.member,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    selfUnassignEventMember: ({ params }) =>
      event("selfUnassignEventMember", write, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.mapId, "mapId"), (mapId) =>
          operations.assignment.selfUnassignMember(
            caller.guild,
            eventId,
            mapId,
            caller.member,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    addEventHero: ({ params, payload }) =>
      event("addEventHero", manage, params, (caller, eventId) =>
        operations.assignment
          .addHero(caller.guild, eventId, payload)
          .pipe(Effect.asVoid),
      ),
    deleteEventHero: ({ params }) =>
      event("deleteEventHero", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.assignment.deleteHero(
            caller.guild,
            eventId,
            heroId,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    updateEventHero: ({ params, payload }) =>
      event("updateEventHero", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.assignment.updateHero(
            caller.guild,
            eventId,
            heroId,
            payload,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    addEventMap: ({ params, payload }) =>
      event("addEventMap", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.assignment.addMap(
            caller.guild,
            eventId,
            heroId,
            payload,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ),
      ),
    deleteEventMap: ({ params }) =>
      event("deleteEventMap", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          Effect.flatMap(stringParameter(params.mapId, "mapId"), (mapId) =>
            operations.assignment.deleteMap(
              caller.guild,
              eventId,
              heroId,
              mapId,
              [...caller.roles],
              caller.accessPolicy,
            ),
          ),
        ).pipe(Effect.asVoid),
      ),
    getEventLocations: ({ params }) =>
      event("getEventLocations", read, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.assignment.getLocations(
            caller.guild,
            eventId,
            heroId,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    createEventLocation: ({ params, payload }) =>
      event("createEventLocation", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.assignment.createLocation(
            caller.guild,
            eventId,
            heroId,
            payload,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    deleteEventLocation: ({ params }) =>
      event("deleteEventLocation", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          Effect.flatMap(
            stringParameter(params.locationId, "locationId"),
            (locationId) =>
              operations.assignment.deleteLocation(
                caller.guild,
                eventId,
                heroId,
                locationId,
                [...caller.roles],
                caller.accessPolicy,
              ),
          ),
        ).pipe(Effect.asVoid),
      ),
    updateEventLocation: ({ params, payload }) =>
      event("updateEventLocation", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          Effect.flatMap(
            stringParameter(params.locationId, "locationId"),
            (locationId) =>
              operations.assignment.updateLocation(
                caller.guild,
                eventId,
                heroId,
                locationId,
                payload,
                [...caller.roles],
                caller.accessPolicy,
              ),
          ),
        ).pipe(Effect.asVoid),
      ),
    reorderEventLocations: ({ params, payload }) =>
      event("reorderEventLocations", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          operations.assignment.reorderLocations(
            caller.guild,
            eventId,
            heroId,
            payload,
            [...caller.roles],
            caller.accessPolicy,
          ),
        ).pipe(Effect.asVoid),
      ),
    assignMapToEventLocation: ({ params, payload }) =>
      event("assignMapToEventLocation", manage, params, (caller, eventId) =>
        Effect.flatMap(stringParameter(params.heroId, "heroId"), (heroId) =>
          Effect.flatMap(stringParameter(params.mapId, "mapId"), (mapId) =>
            operations.assignment.assignMapToLocation(
              caller.guild,
              eventId,
              heroId,
              mapId,
              payload,
              [...caller.roles],
              caller.accessPolicy,
            ),
          ),
        ).pipe(Effect.asVoid),
      ),
  }) satisfies EventEndpointHandlers;
