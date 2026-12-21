import { Effect } from "effect";
import type { UpdateEventSpotsRequest } from "#src/contracts/events/schemas";
import type { EventAccess } from "#src/events/event-access";
import type { EventCatalogMutations } from "#src/events/catalog/event-catalog-mutations";
import type { EventMapAssignments } from "#src/events/coordination/event-map-assignments";

export const makeEventsAssignment = (
  { forHero, forMap, visibleMap }: EventAccess,
  catalogMutations: EventCatalogMutations,
  mapAssignments: EventMapAssignments,
) => ({
  clear: forHero((guild, eventId, heroId) =>
    mapAssignments.clear(guild.id, eventId, heroId),
  ),
  relief: forMap(
    (
      guild,
      eventId,
      mapId,
      memberId: number,
      action: "accept" | "request" | "cancel",
      data: { toMemberId?: number; requestId?: string },
    ) =>
      mapAssignments.relief(guild.id, eventId, mapId, memberId, action, data),
  ),
  setSpots: (
    viewer: Parameters<typeof visibleMap>[0],
    eventId: string,
    mapId: string,
    payload: UpdateEventSpotsRequest,
  ) =>
    visibleMap(viewer, eventId, mapId).pipe(
      Effect.flatMap(({ heroId, npcLvl }) =>
        catalogMutations
          .setSpots(viewer.guild, eventId, heroId, mapId, payload)
          .pipe(
            Effect.andThen(
              mapAssignments.publishStatus(
                viewer.guild.id,
                eventId,
                mapId,
                npcLvl,
              ),
            ),
          ),
      ),
    ),
  assignMember: forMap(mapAssignments.assignMember),
  unassignMember: forMap(mapAssignments.unassignMember),
  selfAssignMember: forMap(
    mapAssignments.assignMember,
    "EventsAssignment.selfAssignMember",
  ),
  selfUnassignMember: forMap(
    mapAssignments.unassignMember,
    "EventsAssignment.selfUnassignMember",
  ),
  addHero: catalogMutations.addHero,
  updateHero: forHero(catalogMutations.updateHero),
  deleteHero: forHero(catalogMutations.deleteHero),
  addMap: forHero(catalogMutations.addMap),
  deleteMap: forMap(catalogMutations.deleteMap),
  getLocations: forHero(
    catalogMutations.getLocations,
    "EventsAssignment.getLocations",
  ),
  createLocation: forHero(catalogMutations.createLocation),
  updateLocation: forHero(catalogMutations.updateLocation),
  deleteLocation: forHero(catalogMutations.deleteLocation),
  reorderLocations: forHero(catalogMutations.reorderLocations),
  assignMapToLocation: forMap(catalogMutations.assignMapToLocation),
});

export type EventsAssignment = ReturnType<typeof makeEventsAssignment>;
