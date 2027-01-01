import { useGetUserLootStats } from "@lootlog/client/main";
import type { StatisticsSearch } from "./statistics-search";

export const useStatisticsLootStats = (search: StatisticsSearch) =>
  useGetUserLootStats(
    {
      days: search.days,
      world: search.world,
      characterId: search.characterId,
      excludedCharacters:
        search.tab === "loots" || search.tab === "legends"
          ? search.excludedCharacters
          : undefined,
    },
    { query: { staleTime: 30_000 } },
  );
