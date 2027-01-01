import { projectHeroSightingRows } from "@/features/hero-sightings/hero-sighting-rows";
import { useTimersWorld } from "@/features/timers/hooks/use-timers-world";
import { useHeroSightings } from "@/hooks/api/use-hero-sightings";
import { useTimersStore } from "@/store/timers.store";
import { useNow } from "@/hooks/ui/use-now";
import { useLoadedHeroTimers } from "@/hooks/api/use-timers";

export const useHeroSightingRows = (showOlder = false) => {
  const { guildId, world } = useTimersWorld();

  const isGrouping = useTimersStore(
    (state) => state.generalConfig.timersGrouping,
  );

  const query = useHeroSightings(world);
  const sightings = query.data ?? [];
  const timers = useLoadedHeroTimers(world, sightings.length > 0);
  const now = useNow(60_000, sightings.length > 0);

  const rows = projectHeroSightingRows(sightings, {
    guildId,
    isGrouping,
    now,
    timers,
    showOlder,
  });

  const hasOlderOnly =
    rows.length === 0 &&
    sightings.some((sighting) => isGrouping || sighting.guildId === guildId);

  return { query, sightings, rows, now, hasOlderOnly };
};
