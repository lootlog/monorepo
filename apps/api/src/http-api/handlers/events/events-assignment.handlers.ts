import { Effect } from "effect";
import type { EventDataOperations } from "#src/events/events.data-layer";
import {
  eventRequirements,
  canConfigureTargets,
  EventsAccessDenied,
} from "./events-authorization.js";
import type {
  EventEndpointBuilders,
  EventEndpointHandlers,
} from "./events-endpoint.js";

const { read, write, manage, assignments } = eventRequirements;

export const eventAssignmentHandlers = (
  { event }: EventEndpointBuilders,
  { assignment }: Pick<EventDataOperations, "assignment">,
) =>
  ({
    clearEventHeroAssignments: ({ params }) =>
      event("clearEventHeroAssignments", assignments, params, (caller, id) =>
        assignment.clear(caller, id, params.heroId),
      ),
    updateEventSpots: ({ params, payload }) =>
      event("updateEventSpots", manage, params, (caller, id) =>
        assignment.setSpots(caller, id, params.mapId, payload),
      ),
    requestEventRelief: ({ params, payload }) =>
      event("requestEventRelief", write, params, (caller, id) =>
        assignment.relief(
          caller,
          id,
          params.mapId,
          caller.member.id,
          "request",
          payload,
        ),
      ),
    acceptEventRelief: ({ params, payload }) =>
      event("acceptEventRelief", write, params, (caller, id) =>
        assignment.relief(
          caller,
          id,
          params.mapId,
          caller.member.id,
          "accept",
          payload,
        ),
      ),
    cancelEventRelief: ({ params, payload }) =>
      event("cancelEventRelief", write, params, (caller, id) =>
        assignment.relief(
          caller,
          id,
          params.mapId,
          caller.member.id,
          "cancel",
          payload,
        ),
      ),
    assignEventMember: ({ params, payload }) =>
      event("assignEventMember", assignments, params, (caller, eventId) =>
        assignment
          .assignMember(caller, eventId, params.mapId, payload.memberId)
          .pipe(Effect.asVoid),
      ),
    unassignEventMember: ({ params, query }) =>
      event("unassignEventMember", assignments, params, (caller, eventId) =>
        assignment
          .unassignMember(caller, eventId, params.mapId, query.memberId)
          .pipe(Effect.asVoid),
      ),
    selfAssignEventMember: ({ params }) =>
      event("selfAssignEventMember", write, params, (caller, eventId) =>
        assignment
          .selfAssignMember(caller, eventId, params.mapId, caller.member.id)
          .pipe(Effect.asVoid),
      ),
    selfUnassignEventMember: ({ params }) =>
      event("selfUnassignEventMember", write, params, (caller, eventId) =>
        assignment
          .selfUnassignMember(caller, eventId, params.mapId, caller.member.id)
          .pipe(Effect.asVoid),
      ),
    addEventHero: ({ params, payload }) =>
      event("addEventHero", manage, params, (caller, eventId) =>
        !canConfigureTargets(caller, [payload])
          ? Effect.fail(
              new EventsAccessDenied({
                status: 403,
                code: "EVENT_EDIT_DENIED",
              }),
            )
          : assignment
              .addHero(caller.guild, eventId, payload, (hero) =>
                canConfigureTargets(caller, [{ npcLvl: hero.npcLvl }]),
              )
              .pipe(Effect.asVoid),
      ),
    deleteEventHero: ({ params }) =>
      event("deleteEventHero", manage, params, (caller, eventId) =>
        assignment
          .deleteHero(caller, eventId, params.heroId)
          .pipe(Effect.asVoid),
      ),
    updateEventHero: ({ params, payload }) =>
      event("updateEventHero", manage, params, (caller, eventId) =>
        !canConfigureTargets(caller, [payload])
          ? Effect.fail(
              new EventsAccessDenied({
                status: 403,
                code: "EVENT_EDIT_DENIED",
              }),
            )
          : assignment
              .updateHero(caller, eventId, params.heroId, payload)
              .pipe(Effect.asVoid),
      ),
    addEventMap: ({ params, payload }) =>
      event("addEventMap", manage, params, (caller, eventId) =>
        assignment.addMap(caller, eventId, params.heroId, payload),
      ),
    deleteEventMap: ({ params }) =>
      event("deleteEventMap", manage, params, (caller, eventId) =>
        assignment
          .deleteMap(caller, eventId, params.mapId, params.heroId)
          .pipe(Effect.asVoid),
      ),
    getEventLocations: ({ params }) =>
      event("getEventLocations", read, params, (caller, eventId) =>
        assignment.getLocations(caller, eventId, params.heroId),
      ),
    createEventLocation: ({ params, payload }) =>
      event("createEventLocation", manage, params, (caller, eventId) =>
        assignment
          .createLocation(caller, eventId, params.heroId, payload)
          .pipe(Effect.asVoid),
      ),
    deleteEventLocation: ({ params }) =>
      event("deleteEventLocation", manage, params, (caller, eventId) =>
        assignment
          .deleteLocation(caller, eventId, params.heroId, params.locationId)
          .pipe(Effect.asVoid),
      ),
    updateEventLocation: ({ params, payload }) =>
      event("updateEventLocation", manage, params, (caller, eventId) =>
        assignment
          .updateLocation(
            caller,
            eventId,
            params.heroId,
            params.locationId,
            payload,
          )
          .pipe(Effect.asVoid),
      ),
    reorderEventLocations: ({ params, payload }) =>
      event("reorderEventLocations", manage, params, (caller, eventId) =>
        assignment
          .reorderLocations(caller, eventId, params.heroId, payload)
          .pipe(Effect.asVoid),
      ),
    assignMapToEventLocation: ({ params, payload }) =>
      event("assignMapToEventLocation", manage, params, (caller, eventId) =>
        assignment
          .assignMapToLocation(
            caller,
            eventId,
            params.mapId,
            params.heroId,
            payload,
          )
          .pipe(Effect.asVoid),
      ),
  }) satisfies EventEndpointHandlers;
