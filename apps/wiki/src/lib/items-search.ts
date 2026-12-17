import {
  type GetItemsCategoriesItem,
  GetItemsDropSourceTypesItem,
  GetItemsExcludedStatKeysItem,
  GetItemsLegendaryBonusesItem,
  type GetItemsParams,
  GetItemsProfessionsItem,
  GetItemsRaritiesItem,
  GetItemsSort,
  GetItemsStatKeysItem,
} from "@lootlog/client/catalog";
import { isEquippableItemType } from "@lootlog/domain/item-type";
import { WIKI_GAME_VERSION } from "@/lib/catalog-links";
import {
  findEquipmentSlot,
  findEquipmentSlotById,
  slotTypes,
} from "@lootlog/domain/equipment-slots";
import { findMargonemWorld } from "@lootlog/domain/margonem-worlds";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { LEGENDARY_BONUS_NAMES } from "@lootlog/ui/components/item-stat-utils";
import { ITEM_TYPE_OPTIONS, RARITY_OPTIONS } from "@/lib/item-options";

export type ItemsSearch = {
  query: string;
  scope: string;
  slot: string;
  types: string;
  professions: string;
  rarities: string;
  minLevel: number | undefined;
  maxLevel: number | undefined;
  stats: string;
  withoutStats: string;
  events: string;
  retired: string;
  world: string;
  bonuses: string;
  bosses: string;
  source: string;
  sort: string;
};

export const itemKindSearch = (
  type: string,
): Pick<ItemsSearch, "slot"> | Pick<ItemsSearch, "types"> => {
  const slot = findEquipmentSlot(type);

  return slot ? { slot: slot.id } : { types: type };
};

export const ITEM_SCOPE_TABS = ["equipment", "other", "all"] as const;

export type ItemScopeTab = (typeof ITEM_SCOPE_TABS)[number];

const ITEM_SEARCH_SCOPES = ["equipment", "other", "crafting", "all"] as const;

export type ItemSearchScope = (typeof ITEM_SEARCH_SCOPES)[number];

const isItemSearchScope = (value: unknown): value is ItemSearchScope =>
  ITEM_SEARCH_SCOPES.some((scope) => scope === value);

export const effectiveScope = (
  search: Pick<ItemsSearch, "query" | "scope" | "types">,
): ItemSearchScope => {
  if (isItemSearchScope(search.scope)) return search.scope;

  if (splitList(search.types).some((type) => !isEquippableItemType(type))) {
    return "other";
  }

  return search.query.trim() ? "all" : "equipment";
};

export const activeScopeTab = (scope: ItemSearchScope): ItemScopeTab =>
  scope === "crafting" ? "other" : scope;

const SCOPE_CATEGORIES: Record<
  ItemSearchScope,
  GetItemsCategoriesItem[] | undefined
> = {
  equipment: ["equipment"],
  crafting: ["crafting"],
  other: ["crafting", "other"],
  all: undefined,
};

export const SORT_OPTIONS = Object.values(GetItemsSort);

type SortOption = (typeof SORT_OPTIONS)[number];

const isSortOption = (value: string): value is SortOption =>
  SORT_OPTIONS.some((option) => option === value);

export const effectiveSort = (
  search: Pick<ItemsSearch, "query" | "sort">,
): SortOption => {
  if (isSortOption(search.sort)) return search.sort;

  return search.query.trim() ? "relevance" : "lvl:desc";
};

export const BOSS_OPTIONS = [
  "TITAN",
  "COLOSSUS",
  "HERO",
  "EVENT_HERO",
  "ELITE3",
  "ELITE2",
] as const;

export const STAT_OPTIONS = [
  "crit",
  "evade",
  "hp",
  "sa",
  "pierce",
  "blok",
  "absorb",
  "critval",
  "heal",
  "manabon",
  "energybon",
  "socket_content",
] as const;

const EVENT_OPTIONS = ["exclude", "only"] as const;

const SOURCE_OPTIONS = ["catalog", "creator"] as const;

type ItemSource = (typeof SOURCE_OPTIONS)[number];

const isItemSource = (value: unknown): value is ItemSource =>
  SOURCE_OPTIONS.some((source) => source === value);

type EventOption = (typeof EVENT_OPTIONS)[number];

const isEventOption = (value: unknown): value is EventOption =>
  EVENT_OPTIONS.some((option) => option === value);

export const splitList = (value: string) =>
  value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

const splitListOf = <Value extends string>(
  values: Readonly<Record<string, Value>>,
  value: string,
) => {
  const accepted = new Set<string>(Object.values(values));

  return splitList(value).filter((entry): entry is Value =>
    accepted.has(entry),
  );
};

export const joinList = (values: readonly string[]) => values.join(",");

const readKnownList = (value: string, known: readonly string[]) =>
  joinList(splitList(value).filter((entry) => known.includes(entry)));

const validateStatFilters = (search: {
  stats?: unknown;
  withoutStats?: unknown;
}) => ({
  stats: readKnownList(String(search.stats ?? ""), STAT_OPTIONS),
  withoutStats: readKnownList(String(search.withoutStats ?? ""), STAT_OPTIONS),
});

export function validateItemsSearch(search: {
  query?: unknown;
  scope?: unknown;
  slot?: unknown;
  types?: unknown;
  professions?: unknown;
  rarities?: unknown;
  minLevel?: unknown;
  maxLevel?: unknown;
  stats?: unknown;
  withoutStats?: unknown;
  events?: unknown;
  retired?: unknown;
  world?: unknown;
  bonuses?: unknown;
  bosses?: unknown;
  source?: unknown;
  sort?: unknown;
}): ItemsSearch {
  return {
    query: typeof search.query === "string" ? search.query : "",
    scope: isItemSearchScope(search.scope) ? search.scope : "",
    slot:
      typeof search.slot === "string" && findEquipmentSlotById(search.slot)
        ? search.slot
        : "",
    types: readKnownList(String(search.types ?? ""), ITEM_TYPE_OPTIONS),
    professions: readKnownList(
      String(search.professions ?? ""),
      PROFESSION_SHORTNAMES,
    ),
    rarities: readKnownList(String(search.rarities ?? ""), RARITY_OPTIONS),
    minLevel: readLevel(String(search.minLevel ?? "")),
    maxLevel: readLevel(String(search.maxLevel ?? "")),
    ...validateStatFilters(search),
    events: isEventOption(search.events) ? search.events : "",
    retired: isEventOption(search.retired) ? search.retired : "",
    world:
      typeof search.world === "string" && findMargonemWorld(search.world)
        ? search.world
        : "",
    bonuses: readKnownList(String(search.bonuses ?? ""), LEGENDARY_BONUS_NAMES),
    bosses: readKnownList(String(search.bosses ?? ""), BOSS_OPTIONS),
    source: isItemSource(search.source) ? search.source : "",
    sort:
      typeof search.sort === "string" && isSortOption(search.sort)
        ? search.sort
        : "",
  };
}

export const readLevel = (value: string) => {
  const level = Number.parseInt(value.replaceAll('"', ""), 10);

  return Number.isInteger(level) && level > 0 ? level : undefined;
};

export const toCatalogParams = (search: ItemsSearch): GetItemsParams => {
  const categories = SCOPE_CATEGORIES[effectiveScope(search)];

  return {
    gameVersion: WIKI_GAME_VERSION,
    search: search.query.trim() || undefined,
    categories,
    types: [...slotTypes(search.slot), ...splitList(search.types)],
    professions: splitListOf(GetItemsProfessionsItem, search.professions),
    rarities: splitListOf(GetItemsRaritiesItem, search.rarities),
    minLevel: search.minLevel,
    maxLevel: search.maxLevel,
    statKeys: splitListOf(GetItemsStatKeysItem, search.stats),
    excludedStatKeys: splitListOf(
      GetItemsExcludedStatKeysItem,
      search.withoutStats,
    ),
    eventItems: isEventOption(search.events) ? search.events : undefined,
    retiredItems: isEventOption(search.retired) ? search.retired : undefined,
    availableSince: findMargonemWorld(search.world)?.openedOn,
    legendaryBonuses: splitListOf(GetItemsLegendaryBonusesItem, search.bonuses),
    dropSourceTypes: splitListOf(GetItemsDropSourceTypesItem, search.bosses),
    sort: effectiveSort(search),
  };
};
