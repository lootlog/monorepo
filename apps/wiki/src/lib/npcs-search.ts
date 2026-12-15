import {
  type CatalogControllerGetNpcsParams,
  CatalogControllerGetNpcsSort,
} from "@lootlog/client/catalog";
import { isCatalogMonth } from "@/lib/catalog-days";
import { WIKI_GAME_VERSION } from "@/lib/catalog-links";
import { joinList, readLevel, splitList } from "@/lib/items-search";
import {
  hasEventMonsters,
  NPC_TYPE_OPTIONS,
  type NpcFilterType,
  npcCatalogFilter,
} from "@/lib/npc-types";

const NPC_EVENT_OPTIONS = ["include", "exclude", "only"] as const;

type NpcEventOption = (typeof NPC_EVENT_OPTIONS)[number];

const isNpcEventOption = (value: unknown): value is NpcEventOption =>
  NPC_EVENT_OPTIONS.some((option) => option === value);

export type NpcsSearch = {
  query: string;
  types: string;
  events: "" | NpcEventOption;
  minLevel: number | undefined;
  maxLevel: number | undefined;
  firstSeen: string;
  sort: string;
};

export const NPC_SORT_OPTIONS = Object.values(CatalogControllerGetNpcsSort);

type NpcSortOption = (typeof NPC_SORT_OPTIONS)[number];

const DEFAULT_NPC_SORT: NpcSortOption = "lvl:desc";

const isNpcSortOption = (value: unknown): value is NpcSortOption =>
  NPC_SORT_OPTIONS.some((option) => option === value);

export const effectiveNpcSort = (search: Pick<NpcsSearch, "sort">) =>
  isNpcSortOption(search.sort) ? search.sort : DEFAULT_NPC_SORT;

const BROWSING_NPC_TYPES: readonly NpcFilterType[] = [
  "TITAN",
  "COLOSSUS",
  "HERO",
  "ELITE3",
  "ELITE2",
  "ELITE",
];

const isBrowsing = (search: Pick<NpcsSearch, "query">) =>
  search.query.trim() === "";

const defaultNpcTypes = (search: Pick<NpcsSearch, "query">) =>
  isBrowsing(search) ? BROWSING_NPC_TYPES : NPC_TYPE_OPTIONS;

const defaultNpcEvents = (search: Pick<NpcsSearch, "query">): NpcEventOption =>
  isBrowsing(search) ? "exclude" : "include";

const knownNpcTypes = (types: string) => {
  const listed = splitList(types);

  return NPC_TYPE_OPTIONS.filter((type) => listed.includes(type));
};

export const npcFilterTypes = (
  search: Pick<NpcsSearch, "query" | "types">,
): readonly NpcFilterType[] =>
  search.types === "" ? defaultNpcTypes(search) : knownNpcTypes(search.types);

export const npcTypesParam = (
  search: Pick<NpcsSearch, "query">,
  types: readonly NpcFilterType[],
) => {
  const ordered = NPC_TYPE_OPTIONS.filter((type) => types.includes(type));
  const defaults = defaultNpcTypes(search);

  return ordered.length === 0 ||
    (ordered.length === defaults.length &&
      ordered.every((type) => defaults.includes(type)))
    ? ""
    : joinList(ordered);
};

export const npcEvents = (
  search: Pick<NpcsSearch, "query" | "types" | "events">,
): NpcEventOption | undefined =>
  hasEventMonsters(npcFilterTypes(search))
    ? search.events || defaultNpcEvents(search)
    : undefined;

export const npcEventsParam = (
  search: Pick<NpcsSearch, "query">,
  events: NpcEventOption,
) => (events === defaultNpcEvents(search) ? "" : events);

export function validateNpcsSearch(search: {
  query?: unknown;
  types?: unknown;
  events?: unknown;
  minLevel?: unknown;
  maxLevel?: unknown;
  firstSeen?: unknown;
  sort?: unknown;
}): NpcsSearch {
  return {
    query: String(search.query ?? ""),
    types: joinList(knownNpcTypes(String(search.types ?? ""))),
    events: isNpcEventOption(search.events) ? search.events : "",
    minLevel: readLevel(String(search.minLevel ?? "")),
    maxLevel: readLevel(String(search.maxLevel ?? "")),
    firstSeen: isCatalogMonth(search.firstSeen) ? search.firstSeen : "",
    sort: isNpcSortOption(search.sort) ? search.sort : "",
  };
}

export const toNpcCatalogParams = (search: NpcsSearch) => {
  const sort = effectiveNpcSort(search);

  const types = npcFilterTypes(search);
  const events = npcEvents(search);

  const filter = npcCatalogFilter(
    types.length === NPC_TYPE_OPTIONS.length ? [] : types,
    events === undefined || events === "include" ? "" : events,
  );

  return {
    gameVersion: WIKI_GAME_VERSION,
    search: search.query.trim() || undefined,
    types: filter.types,
    bossOrigins: filter.bossOrigins,
    minLevel: search.minLevel,
    maxLevel: search.maxLevel,
    firstSeenMonth: search.firstSeen || undefined,
    sort: sort === DEFAULT_NPC_SORT ? undefined : sort,
  } satisfies CatalogControllerGetNpcsParams;
};

export type NpcSearchParams = ReturnType<typeof toNpcCatalogParams>;
