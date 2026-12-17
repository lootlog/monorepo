import { useGetUserLootStats } from "@lootlog/client/main";
import type { StatisticsSearch } from "./statistics-search";

export const useStatisticsLootStats = (search: StatisticsSearch) =>
  useGetUserLootStats(
    {
      days: search.days,
      world: search.world,
      characterId: search.characterId,
    },
    { query: { staleTime: 30_000 } },
  );
