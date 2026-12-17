import { useGuildWorld } from "@/hooks/context/use-guild-world";
import { useGuildId } from "@/hooks/context/use-guild-id";
import {
  useLootsControllerResolveLootItemByHid,
  type LootsControllerResolveLootItemByHidParams,
} from "@lootlog/client/main";
import {
  useCatalogControllerGetItems,
  useCatalogControllerGetNpcs,
} from "@lootlog/client/catalog";
import { usePlayersControllerGetPlayers } from "@lootlog/client/search";
import { uniqBy } from "es-toolkit";
import { useState } from "react";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import { useLootFilterOptions } from "./use-loot-filter-options";

import type { LootsFilters } from "@/hooks/use-loots-filters";
import { formatItemHid, parseItemHid } from "@/lib/utils/hid-detection";
import { useTranslation } from "react-i18next";

const DEFAULT_DEBOUNCE_MS = 500;

export const ITEM_SEARCH_MINIMUM_LENGTH = 2;

const useNameSearch = () => {
  const [value, setValue] = useState("");
  const query = value.trim();
  const debounced = useDebounce(query, DEFAULT_DEBOUNCE_MS);

  return { value, setValue, debounced, pending: query !== debounced };
};

const getHidQueryState = (
  hid: string | null | undefined,
  world: string | null | undefined,
) => {
  const parsedHid = parseItemHid(hid && world ? formatItemHid(hid, world) : "");

  const queryParams: LootsControllerResolveLootItemByHidParams | undefined =
    parsedHid ? { hid: parsedHid.hid, world: parsedHid.world } : undefined;

  return {
    queryParams,
    fallbackQueryParams: queryParams ?? { hid: "" },
  };
};

const uniqueByName = <Hit extends { name: string }>(hits: Hit[] | undefined) =>
  uniqBy(hits ?? [], (hit) => hit.name);

const hasLevelRange = (min: string, max: string) => Number(Boolean(min || max));

const getFilterSectionState = (filters: LootsFilters) => {
  const npcActiveFilterCount =
    filters.npcTypes.length +
    filters.npcs.length +
    hasLevelRange(filters.npcLevelMin, filters.npcLevelMax);

  const itemActiveFilterCount =
    filters.rarities.length +
    filters.professions.length +
    filters.itemNames.length +
    Number(Boolean(filters.hid)) +
    hasLevelRange(filters.itemLevelMin, filters.itemLevelMax);

  const playerActiveFilterCount =
    filters.players.length +
    hasLevelRange(filters.playerLevelMin, filters.playerLevelMax);

  return {
    npcActiveFilterCount,
    itemActiveFilterCount,
    playerActiveFilterCount,
    totalActiveFilterCount:
      npcActiveFilterCount +
      itemActiveFilterCount +
      playerActiveFilterCount +
      Number(Boolean(filters.search)),
  };
};

const toLevelNumber = (value: string) =>
  value.length > 0 ? Number(value) : undefined;

export const toLevelFilterValue = (value: number | undefined) =>
  value === undefined ? "" : String(value);

const getLootLevelRanges = (filters: LootsFilters) => ({
  npc: {
    min: toLevelNumber(filters.npcLevelMin),
    max: toLevelNumber(filters.npcLevelMax),
  },
  item: {
    min: toLevelNumber(filters.itemLevelMin),
    max: toLevelNumber(filters.itemLevelMax),
  },
  player: {
    min: toLevelNumber(filters.playerLevelMin),
    max: toLevelNumber(filters.playerLevelMax),
  },
});

export const useLootFilterFields = (
  filters: LootsFilters,
  updateFilters: (patch: Partial<LootsFilters>) => void,
) => {
  const { t } = useTranslation();

  const {
    defaultQuickFilters,
    npcTypeOptions,
    professionOptions,
    rarityOptions,
  } = useLootFilterOptions();

  const { world } = useGuildWorld();
  const guildId = useGuildId();

  const levelRanges = getLootLevelRanges(filters);
  const players = useNameSearch();
  const npcs = useNameSearch();
  const items = useNameSearch();

  const playersSearchParams = players.debounced
    ? { search: players.debounced, world: world || "" }
    : undefined;

  const npcsSearchParams =
    npcs.debounced.length > 0
      ? { search: npcs.debounced, limit: 10 }
      : undefined;

  const itemsSearchParams = {
    limit: 10,
    search: items.debounced,
  };

  const playersQuery = usePlayersControllerGetPlayers(playersSearchParams, {
    query: {
      enabled: players.debounced.length > 0,
    },
  });

  const npcsQuery = useCatalogControllerGetNpcs(npcsSearchParams, {
    query: {
      enabled: npcs.debounced.length > 0,
    },
  });

  const itemsQuery = useCatalogControllerGetItems(itemsSearchParams, {
    query: {
      enabled: items.debounced.length >= ITEM_SEARCH_MINIMUM_LENGTH,
    },
  });

  const {
    queryParams: hidItemQueryParams,
    fallbackQueryParams: hidItemFallbackQueryParams,
  } = getHidQueryState(filters.hid, world);

  const { data: hidItem } = useLootsControllerResolveLootItemByHid(
    { guildId: guildId ?? "" },
    hidItemFallbackQueryParams,
    {
      query: {
        enabled: !!guildId && !!hidItemQueryParams,
      },
    },
  );

  const playerHits = uniqueByName(playersQuery.data);
  const npcHits = uniqueByName(npcsQuery.data?.hits);
  const itemHits = uniqueByName(itemsQuery.data?.hits);

  const isPlayersSearching = players.pending || playersQuery.isFetching;

  const isNpcsSearching = npcs.pending || npcsQuery.isFetching;

  const isItemsSearching = items.pending || itemsQuery.isFetching;

  const {
    npcActiveFilterCount,
    itemActiveFilterCount,
    playerActiveFilterCount,
    totalActiveFilterCount,
  } = getFilterSectionState(filters);

  const clearNpcFilters = () =>
    updateFilters({ npcTypes: [], npcs: [], npcLevelMin: "", npcLevelMax: "" });

  const clearItemFilters = () =>
    updateFilters({
      rarities: [],
      professions: [],
      itemNames: [],
      hid: "",
      itemLevelMin: "",
      itemLevelMax: "",
    });

  const clearPlayerFilters = () =>
    updateFilters({ players: [], playerLevelMin: "", playerLevelMax: "" });

  return {
    t,
    filters,
    defaultQuickFilters,
    totalActiveFilterCount,
    clearNpcFilters,
    clearItemFilters,
    clearPlayerFilters,
    npcActiveFilterCount,
    npcTypeOptions,
    updateFilters,
    npcHits,
    npcsSearchValue: npcs.value,
    setNpcsSearchValue: npcs.setValue,
    isNpcsSearching,
    npcsSearchError: npcsQuery.isError,
    levelRanges,
    itemActiveFilterCount,
    rarityOptions,
    professionOptions,
    itemHits,
    itemsSearchValue: items.value,
    setItemsSearchValue: items.setValue,
    isItemsSearching,
    itemsSearchError: itemsQuery.isError,
    hidItem,
    playerActiveFilterCount,
    playerHits,
    playersSearchValue: players.value,
    setPlayersSearchValue: players.setValue,
    isPlayersSearching,
    playersSearchError: playersQuery.isError,
  };
};
