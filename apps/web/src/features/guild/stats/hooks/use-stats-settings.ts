import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import type { RankingSort } from "../utils/filter-ranked-members";
import type { AnySchema } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useDebouncedQuery } from "@lootlog/ui/hooks/use-debounced-query";
import { useGuildWorld } from "@/hooks/context/use-guild-world";
import { findKilledNpcType, type KilledNpcType } from "@/constants/npc";
import type { KillStatsPeriod } from "@/features/kills/kill-stats-period";
import {
  type SearchParamsPatch,
  useSearchParamsState,
} from "@/lib/router/search-params";
import { statsSearchParams, type StatsSearch } from "../stats-search";

const SEARCH_PUBLISH_DELAY_MS = 500;

export type StatsSettings = {
  minLvl: string;
  maxLvl: string;
  npcType: KilledNpcType | "ALL";
  period: KillStatsPeriod;
  search: string;
  world: string | null;
};

const toStatsSettings = (
  search: StatsSearch,
  world: string | null,
): StatsSettings => ({
  minLvl: search.minLvl,
  maxLvl: search.maxLvl,
  npcType: search.npcType ?? "ALL",
  period: search.period ?? "all",
  search: search.search,
  world,
});

const hasActiveStatsFilters = (search: StatsSearch) =>
  Boolean(search.minLvl) ||
  Boolean(search.maxLvl) ||
  search.npcType !== undefined ||
  search.period !== undefined ||
  Boolean(search.search);

export const readStatsSettings = (search: AnySchema, world: string | null) =>
  toStatsSettings(statsSearchParams.read(search), world);

export const useStatsSettings = () => {
  const { world } = useGuildWorld();

  const [search, setSearch] = useSearchParamsState(statsSearchParams, {
    history: "push",
  });

  const [searchDraft, setSearchDraft] = useDebouncedQuery(
    search.search,
    (value) =>
      setSearch({ search: value || null, page: null }, { history: "replace" }),
    SEARCH_PUBLISH_DELAY_MS,
  );

  const pageWorld = useRef(world);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- drops the page from the URL when the guild world changes elsewhere
  useEffect(() => {
    if (pageWorld.current === world) return;

    pageWorld.current = world;
    setSearch({ page: null });
  }, [world, setSearch]);

  const updateFilters = (next: SearchParamsPatch<StatsSearch>) => {
    setSearch({ ...next, page: null });
  };

  const settings = toStatsSettings(search, world);

  const periodFilter = {
    period: settings.period,
    onPeriodChange: (period: KillStatsPeriod) =>
      updateFilters({ period: period === "all" ? null : period }),
  };

  const levelFilters = {
    ...periodFilter,
    level: {
      minLvl: settings.minLvl,
      maxLvl: settings.maxLvl,
      onMinLvlChange: (minLvl: string) =>
        updateFilters({ minLvl: minLvl || null }),
      onMaxLvlChange: (maxLvl: string) =>
        updateFilters({ maxLvl: maxLvl || null }),
    },
  };

  const npcFilters = {
    ...levelFilters,
    npcType: {
      types: TRACKABLE_NPC_TYPES,
      value: search.npcType,
      onValueChange: (value: string | null) => {
        if (value === null) return;
        const npcType = findKilledNpcType(value);

        if (value !== "ALL" && !npcType) return;
        updateFilters({ npcType: npcType ?? null });
      },
    },
  };

  return {
    settings,
    periodFilter,
    levelFilters,
    npcFilters,
    rankingSort: {
      field: search.sort ?? "total",
      asc: search.asc === true,
    } as const,
    setRankingSort: ({ field, asc }: RankingSort) =>
      updateFilters({
        sort: field === "total" ? null : field,
        asc: asc || null,
      }),
    searchDraft,
    hasActiveFilters: hasActiveStatsFilters(search),
    pageIndex: Math.max((search.page ?? 1) - 1, 0),
    setPageIndex: (pageIndex: number) => {
      setSearch({ page: pageIndex > 0 ? pageIndex + 1 : null });
    },
    setSearch: setSearchDraft,
    resetFilters: () => {
      setSearchDraft("");
      setSearch(null);
    },
  };
};
