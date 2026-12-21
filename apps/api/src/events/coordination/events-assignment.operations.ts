import type { EventAccess } from "#src/events/event-access";
import type { EventCatalogMutations } from "#src/events/catalog/event-catalog-mutations";
import type { EventMapAssignments } from "#src/events/coordination/event-map-assignments";

export const makeEventsAssignment = (
  { forHero, forMap }: EventAccess,
  catalogMutations: EventCatalogMutations,
  mapAssignments: EventMapAssignments,
) => ({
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
