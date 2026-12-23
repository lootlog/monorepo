import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import type { EventHeroNpc } from "@/lib/api/event-types";
import { isMapCovered } from "../components/maps/map-status";
import type { ReadMapOccupancy } from "../hooks/queries/use-map-occupancy";

export const getHeroMaps = (hero: EventHeroNpc) => [
  ...(hero.locations ?? []).flatMap((location) => location.maps),
  ...(hero.maps ?? []),
];

export function getHeroMapCoverage(
  hero: EventHeroNpc,
  occupancyOf: ReadMapOccupancy,
) {
  const policy = activeEventTarget(hero);
  const found = getHeroMaps(hero).map((map) => occupancyOf(map, policy));

  return {
    covered: found.filter(isMapCovered).length,
    empty: found.filter(({ state }) => state === "EMPTY").length,
    known: found.every(({ state }) => state !== "UNKNOWN"),
  };
}
