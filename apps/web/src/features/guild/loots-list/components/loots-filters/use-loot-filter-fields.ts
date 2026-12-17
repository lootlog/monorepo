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

const getEntitySearchParams = (
  search: string,
  world: string | null | undefined,
) => (search.length > 0 ? { search, world: world || "" } : undefined);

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
  const [playersSearchValue, setPlayersSearchValue] = useState("");

  const debouncedPlayersSearchValue = useDebounce(
    playersSearchValue,
    DEFAULT_DEBOUNCE_MS,
  );

  const [npcsSearchValue, setNpcsSearchValue] = useState("");

  const debouncedNpcsSearchValue = useDebounce(
    npcsSearchValue,
    DEFAULT_DEBOUNCE_MS,
  );

  const [itemsSearchValue, setItemsSearchValue] = useState("");

  const debouncedItemsSearchValue = useDebounce(
    itemsSearchValue,
    DEFAULT_DEBOUNCE_MS,
  );

  const playersSearchParams = getEntitySearchParams(
    debouncedPlayersSearchValue,
    world,
  );

  const npcsSearchParams =
    debouncedNpcsSearchValue.length > 0
      ? { search: debouncedNpcsSearchValue, limit: 10 }
      : undefined;

  const itemsSearchParams = {
    limit: 10,
    search: debouncedItemsSearchValue,
  };

  const playersQuery = usePlayersControllerGetPlayers(playersSearchParams, {
    query: {
      enabled: debouncedPlayersSearchValue.length > 0,
    },
  });

  const npcsQuery = useCatalogControllerGetNpcs(npcsSearchParams, {
    query: {
      enabled: debouncedNpcsSearchValue.length > 0,
    },
  });

  const itemsQuery = useCatalogControllerGetItems(itemsSearchParams, {
    query: {
      enabled: debouncedItemsSearchValue.length >= 2,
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

  const isPlayersSearching =
    playersSearchValue !== debouncedPlayersSearchValue ||
    playersQuery.isFetching;

  const isNpcsSearching =
    npcsSearchValue !== debouncedNpcsSearchValue || npcsQuery.isFetching;

  const isItemsSearching =
    itemsSearchValue !== debouncedItemsSearchValue || itemsQuery.isFetching;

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
    npcsSearchValue,
    setNpcsSearchValue,
    isNpcsSearching,
    npcsSearchError: npcsQuery.isError,
    levelRanges,
    itemActiveFilterCount,
    rarityOptions,
    professionOptions,
    itemHits,
    itemsSearchValue,
    setItemsSearchValue,
    isItemsSearching,
    itemsSearchError: itemsQuery.isError,
    hidItem,
    playerActiveFilterCount,
    playerHits,
    playersSearchValue,
    setPlayersSearchValue,
    isPlayersSearching,
    playersSearchError: playersQuery.isError,
  };
};
