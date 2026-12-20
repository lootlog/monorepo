import { useState } from "react";
import type { LevelRange } from "@/components/level-range-filter";
import {
  DEFAULT_ONLINE_PLAYERS_FILTERS,
  type ProfessionFilterValue,
} from "@/features/online-players/online-players-list.helpers";
import { useOnlinePlayersStore } from "@/features/online-players/online-players.store";
import { getCharacterFilterKey } from "@/lib/character-filter-scope";

export const useOnlinePlayersFilters = (
  guildId: string | undefined,
  filterScope: string | null | undefined,
) => {
  const filtersByScope = useOnlinePlayersStore((state) => state.filtersByScope);
  const setFilters = useOnlinePlayersStore((state) => state.setFilters);
  const [searchQuery, setSearchQuery] = useState("");
  const scope = guildId && filterScope ? { guildId, filterScope } : null;

  const filters =
    (scope &&
      filtersByScope[
        getCharacterFilterKey(scope.filterScope, scope.guildId)
      ]) ??
    DEFAULT_ONLINE_PLAYERS_FILTERS;

  const areFiltersActive = [
    searchQuery.trim().length > 0,
    filters.minLvl !== DEFAULT_ONLINE_PLAYERS_FILTERS.minLvl,
    filters.maxLvl !== DEFAULT_ONLINE_PLAYERS_FILTERS.maxLvl,
    filters.selectedProfession !==
      DEFAULT_ONLINE_PLAYERS_FILTERS.selectedProfession,
  ].some(Boolean);

  const update = (next: typeof DEFAULT_ONLINE_PLAYERS_FILTERS) => {
    if (scope) setFilters(scope.filterScope, scope.guildId, next);
  };

  return {
    searchQuery,
    setSearchQuery,
    filters,
    areFiltersActive,
    setLevelRange: (range: LevelRange) => update({ ...filters, ...range }),
    setProfession: (profession: ProfessionFilterValue) =>
      update({ ...filters, selectedProfession: profession }),
    resetFilters: () => {
      setSearchQuery("");
      update({ ...DEFAULT_ONLINE_PLAYERS_FILTERS });
    },
  };
};
