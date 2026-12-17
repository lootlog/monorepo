import { createQueryFilters } from "@/hooks/create-query-filters";
import { useGuildWorld } from "@/hooks/context/use-guild-world";
import type { LootsControllerGetLootStatsPeriod as LootStatsPeriod } from "@lootlog/client/main";
import { lootStatsSearchParams } from "../stats-search";

export const DEFAULT_LOOT_STATS_PERIOD: LootStatsPeriod = "7d";

const useLootStatsFilters = createQueryFilters(lootStatsSearchParams);

export const useLootStatsSettings = () => {
  const { world } = useGuildWorld();
  const { filters, setFilters, clearFilters } = useLootStatsFilters();

  return {
    settings: {
      period: filters.period ?? DEFAULT_LOOT_STATS_PERIOD,
      excludeColossus: filters.excludeColossus ?? false,
      world,
    },
    setPeriod: (period: LootStatsPeriod) => {
      setFilters({
        period: period === DEFAULT_LOOT_STATS_PERIOD ? null : period,
      });
    },
    setExcludeColossus: (excludeColossus: boolean) => {
      setFilters({ excludeColossus: excludeColossus || null });
    },
    resetFilters: clearFilters,
  };
};
