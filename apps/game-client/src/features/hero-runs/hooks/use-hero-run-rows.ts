import type { HeroRunResponseDto } from "@lootlog/client/main";
import { useSession } from "@/hooks/auth/use-session";
import { useLoadedHeroSightings } from "@/hooks/api/use-hero-sightings";
import { useLoadedHeroTimers } from "@/hooks/api/use-timers";
import { useNow } from "@/hooks/ui/use-now";
import { projectHeroRunRows } from "@lootlog/domain/hero-run-rows";
import { useHeroRunsStore } from "../hero-runs.store";

export const useHeroRunRows = (
  guildId: string,
  world: string,
  runs: readonly HeroRunResponseDto[],
) => {
  const heroes = useHeroRunsStore((state) => state.heroes);
  const userId = useSession().data?.user.id;
  const timers = useLoadedHeroTimers(world, heroes.length > 0) ?? [];
  const sightings = useLoadedHeroSightings([world]);
  const now = useNow(15_000, heroes.length > 0);

  return {
    now,
    rows: projectHeroRunRows(
      heroes.map((hero) => ({ guildId, world, hero })),
      {
        userId,
        now,
        runs,
        timers,
        sightings,
      },
    ),
  };
};
