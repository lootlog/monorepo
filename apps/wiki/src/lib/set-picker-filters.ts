import type { ItemsSearch } from "@/lib/items-search";

export type SetPickerFilters = Pick<
  ItemsSearch,
  | "rarities"
  | "minLevel"
  | "maxLevel"
  | "stats"
  | "withoutStats"
  | "events"
  | "retired"
  | "world"
  | "bonuses"
  | "bosses"
>;

export const EMPTY_SET_PICKER_FILTERS: SetPickerFilters = {
  rarities: "",
  minLevel: undefined,
  maxLevel: undefined,
  stats: "",
  withoutStats: "",
  events: "",
  retired: "",
  world: "",
  bonuses: "",
  bosses: "",
};

const PANEL_FILTERS = [
  "stats",
  "withoutStats",
  "events",
  "retired",
  "world",
  "bonuses",
  "bosses",
] as const;

export const setPickerFilterCount = (filters: SetPickerFilters) =>
  PANEL_FILTERS.filter((key) => filters[key] !== "").length +
  (filters.minLevel === undefined && filters.maxLevel === undefined ? 0 : 1);

export const withSetPickerFilters = (
  filters: SetPickerFilters,
  change: Partial<ItemsSearch>,
): SetPickerFilters => ({
  rarities: change.rarities ?? filters.rarities,
  minLevel: "minLevel" in change ? change.minLevel : filters.minLevel,
  maxLevel: "maxLevel" in change ? change.maxLevel : filters.maxLevel,
  stats: change.stats ?? filters.stats,
  withoutStats: change.withoutStats ?? filters.withoutStats,
  events: change.events ?? filters.events,
  retired: change.retired ?? filters.retired,
  world: change.world ?? filters.world,
  bonuses: change.bonuses ?? filters.bonuses,
  bosses: change.bosses ?? filters.bosses,
});
