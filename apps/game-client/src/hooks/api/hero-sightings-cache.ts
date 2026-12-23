import type { QueryClient } from "@tanstack/react-query";
import {
  getGetHeroSightingHistoryQueryKey,
  type HeroSightingResponseDto,
} from "@lootlog/client/main";
import { upsertNewestHeroSighting } from "@lootlog/domain/hero-sightings";
import { queryKeys } from "@/lib/query-keys";
import { upsertQueryRows } from "@/lib/upsert-query-rows";

export const upsertHeroSightings = (
  queryClient: QueryClient,
  sightings: readonly HeroSightingResponseDto[],
): void => {
  for (const sighting of sightings) {
    void queryClient.invalidateQueries({
      queryKey: getGetHeroSightingHistoryQueryKey(
        { guildId: sighting.guildId },
        { world: sighting.world, hero: sighting.hero.key },
      ),
      exact: true,
    });

    upsertQueryRows<HeroSightingResponseDto>(
      queryClient,
      queryKeys.heroSightings(sighting.world),
      (current) => upsertNewestHeroSighting(current, sighting),
    );
  }
};
