import type { QueryClient } from "@tanstack/react-query";
import { orderBy } from "es-toolkit";
import {
  type GetItemsParams,
  type CatalogItemDto,
  getGetItemsQueryOptions,
} from "@lootlog/client/catalog";
import { itemForCharacter } from "@lootlog/domain/elastic-level";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import {
  findEquipmentSlot,
  type EquipmentSlotId,
} from "@lootlog/domain/equipment-slots";
import {
  DisplayItemRarity,
  itemRarityRank,
  resolveItemRarity,
} from "@lootlog/domain/item-rarity";
import { parseItemStatEntries } from "@lootlog/domain/item-stat";
import {
  isSameUpgrade,
  NO_UPGRADE,
  reforgeItem,
} from "@lootlog/domain/item-upgrade";
import { toCatalogParams } from "@/lib/items-search";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";

export const BUILD_SLOTS = [
  "weapon",
  "secondary",
  "armor",
  "helmet",
  "gloves",
  "boots",
  "ring",
  "necklace",
  "blessing",
] as const satisfies readonly EquipmentSlotId[];

export type BuildSlotId = (typeof BUILD_SLOTS)[number];

export const buildSlotOf = (slotId: EquipmentSlotId) =>
  BUILD_SLOTS.find((buildSlot) => buildSlot === slotId);

export const changedSlots = (from: EquipmentSet, to: EquipmentSet) =>
  BUILD_SLOTS.filter(
    (slotId) =>
      from.items[slotId] !== to.items[slotId] ||
      !isSameUpgrade(
        from.upgrades[slotId] ?? NO_UPGRADE,
        to.upgrades[slotId] ?? NO_UPGRADE,
      ),
  );

export type BuildItemRef = Pick<CatalogItemDto, "id" | "name">;

export type BuildItemFilters = {
  readonly referenceOnly?: boolean;
  readonly excludedItems: readonly BuildItemRef[];
  readonly availableOnly?: boolean;
  readonly availableItems?: readonly BuildItemRef[];
  readonly allowedItems?: readonly BuildItemRef[];
  readonly withoutEvents: boolean;
  readonly withoutRetired: boolean;
  readonly excludedSources: readonly string[];
  readonly rarities: readonly string[];
  readonly minLevel: number | null;
  readonly maxLevel: number | null;
};

export type SlotItemOverrides = Partial<
  Pick<
    BuildItemFilters,
    "withoutEvents" | "withoutRetired" | "minLevel" | "allowedItems"
  >
>;

export type BuildItemRules = {
  readonly all: BuildItemFilters;
  readonly slots: Partial<Record<BuildSlotId, SlotItemOverrides>>;
};

export const LEVELLESS_SLOTS: ReadonlySet<BuildSlotId> = new Set(["blessing"]);

export const slotItemFilters = (
  rules: BuildItemRules,
  slotId: BuildSlotId,
): BuildItemFilters => ({
  ...rules.all,
  ...rules.slots[slotId],
  ...(LEVELLESS_SLOTS.has(slotId) && { rarities: [] }),
});

export type SlotItemFilters = (slotId: BuildSlotId) => BuildItemFilters;

export type BuildItemKind = {
  readonly types?: readonly string[];
  readonly stats?: readonly string[];
  readonly withoutStats?: readonly string[];
};

export type BuildItemKinds = Partial<Record<BuildSlotId, BuildItemKind>>;

const isOverride = <Value>(
  value: Value | null | undefined,
  inherited: Value,
): value is Value =>
  value !== undefined && value !== null && value !== inherited;

export const withSlotFilters = (
  rules: BuildItemRules,
  slotId: BuildSlotId,
  change: SlotItemOverrides,
): BuildItemRules => {
  const { withoutEvents, withoutRetired, minLevel, allowedItems } = {
    ...rules.slots[slotId],
    ...change,
  };

  const { all } = rules;

  const kept: {
    -readonly [Key in keyof SlotItemOverrides]: SlotItemOverrides[Key];
  } = {};

  if (isOverride(withoutEvents, all.withoutEvents))
    kept.withoutEvents = withoutEvents;

  if (isOverride(withoutRetired, all.withoutRetired))
    kept.withoutRetired = withoutRetired;

  if (isOverride(minLevel, all.minLevel)) kept.minLevel = minLevel;

  if (allowedItems?.length) kept.allowedItems = allowedItems;

  const { [slotId]: _replaced, ...others } = rules.slots;

  return {
    ...rules,
    slots:
      Object.keys(kept).length > 0 ? { ...others, [slotId]: kept } : others,
  };
};

export const BUILD_ITEM_LIST_LIMIT = 96;

const candidateIds = ({
  availableOnly,
  availableItems,
  allowedItems,
}: BuildItemFilters) => {
  const allowed = allowedItems?.map(({ id }) => id);

  if (!availableOnly) return allowed;
  const available = (availableItems ?? []).map(({ id }) => id);

  return allowed ? available.filter((id) => allowed.includes(id)) : available;
};

const UNRANKED_POOL_SIZE = 24;

const RARITY_SHARES = [
  [DisplayItemRarity.LEGENDARY, 12],
  [DisplayItemRarity.HEROIC, 14],
  [DisplayItemRarity.UPGRADED, 4],
  [DisplayItemRarity.UNIQUE, 8],
] as const;

const POOL_LEVEL_FLOOR = 0.75;

type PoolTier = {
  readonly ids?: number[];
  readonly rarities: readonly string[];
  readonly minLevel: number | undefined;
};

const ANY_RARITY: PoolTier = { rarities: [], minLevel: undefined };

export const poolMinLevel = (level: number | null) =>
  level === null ? null : Math.floor(level * POOL_LEVEL_FLOOR);

const poolTiers = (
  level: number | null,
  slotId: BuildSlotId,
  filters: BuildItemFilters,
): PoolTier[] =>
  LEVELLESS_SLOTS.has(slotId)
    ? [ANY_RARITY]
    : RARITY_SHARES.flatMap(([rarity]) =>
        filters.rarities.length === 0 || filters.rarities.includes(rarity)
          ? [
              {
                rarities: [rarity],
                minLevel: filters.minLevel ?? poolMinLevel(level) ?? undefined,
              },
            ]
          : [],
      );

const buildPoolParams = (
  character: Pick<EquipmentSet, "profession" | "level">,
  slotId: BuildSlotId,
  filters: BuildItemFilters,
  tier: PoolTier,
  kind: BuildItemKind,
): GetItemsParams => ({
  ...toCatalogParams({
    ...EMPTY_ITEMS_SEARCH,
    scope: "equipment",
    slot: kind.types ? "" : slotId,
    types: kind.types?.join(",") ?? "",
    professions: character.profession ?? "",
    minLevel: tier.minLevel,
    maxLevel: LEVELLESS_SLOTS.has(slotId)
      ? undefined
      : (filters.maxLevel ?? character.level ?? undefined),
    rarities: tier.rarities.join(","),
    sort: "lvl:desc",
  }),
  ids: tier.ids,
  limit: BUILD_ITEM_LIST_LIMIT,
});

const LEVEL_STAT_KEYS: ReadonlySet<string> = new Set([
  "lvl",
  "lvlnext",
  "lvlupgs",
  "lvlupgcost",
]);

const builtStats = (item: CatalogItemDto, level: number | null) => {
  const looted = itemForCharacter(item, level);

  const built = reforgeItem(
    looted,
    Math.max(0, (level ?? looted.lvl) - looted.lvl),
  );

  return new Map(
    parseItemStatEntries(built.stat).flatMap(({ key, value }) =>
      LEVEL_STAT_KEYS.has(key) ? [] : [[key, String(value).split(",")]],
    ),
  );
};

const isAtLeast = (value: string, other: string) =>
  value === other ||
  (value !== "" && other !== "" && Number(value) >= Number(other));

export const withoutDominated = (
  items: readonly CatalogItemDto[],
  level: number | null,
) => {
  const stats = new Map(items.map((item) => [item, builtStats(item, level)]));

  const dominates = (better: CatalogItemDto, worse: CatalogItemDto) => {
    const strong = stats.get(better);
    const weak = stats.get(worse);

    return (
      strong !== undefined &&
      weak !== undefined &&
      better.type === worse.type &&
      strong.size === weak.size &&
      [...weak].every(([key, values]) => {
        const stronger = strong.get(key);

        return (
          stronger?.length === values.length &&
          values.every((value, index) =>
            isAtLeast(stronger[index] ?? "", value),
          )
        );
      })
    );
  };

  return items.filter(
    (item, index) =>
      !items.some(
        (other, otherIndex) =>
          other !== item &&
          dominates(other, item) &&
          (otherIndex < index || !dominates(item, other)),
      ),
  );
};

const RARITY_SHARE: ReadonlyMap<string, number> = new Map(RARITY_SHARES);

const sharedByRarity = (items: readonly CatalogItemDto[]) => {
  const taken = new Map<string, number>();

  return items.filter((item) => {
    const rarity = resolveItemRarity(item.rarity);
    const rank = taken.get(rarity) ?? 0;

    taken.set(rarity, rank + 1);

    return rank < (RARITY_SHARE.get(rarity) ?? 0);
  });
};

const AUCTION_TIERS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
  "XIII",
  "XIV",
  "XV",
  "XVI",
  "XVII",
  "XVIII",
  "XIX",
  "XX",
  "XXI",
  "XXII",
  "XXIII",
  "XXIV",
  "XXV",
  "XXVI",
  "XXVII",
  "XXVIII",
];

export const allowedReferenceItem = (item: CatalogItemDto) => {
  if (item.retired) return false;

  const slot = findEquipmentSlot(item.type)?.id;
  const tier = / ([IVX]+)$/.exec(item.name)?.[1];

  if (!tier || (slot !== "weapon" && slot !== "secondary")) return !item.event;

  return tier === AUCTION_TIERS[(item.lvl - 30) / 10];
};

export const isSkippedItem = (
  item: CatalogItemDto,
  filters: BuildItemFilters,
) =>
  filters.excludedItems.some((excluded) => excluded.id === item.id) ||
  (filters.referenceOnly && !allowedReferenceItem(item)) ||
  (filters.withoutEvents && item.event) ||
  (filters.withoutRetired && item.retired) ||
  (filters.rarities.length > 0 &&
    !filters.rarities.includes(resolveItemRarity(item.rarity))) ||
  item.droppedBy.some(
    (source) =>
      source.type !== null && filters.excludedSources.includes(source.type),
  );

const isOfKind = (item: CatalogItemDto, kind: BuildItemKind) => {
  if (kind.types && (!item.type || !kind.types.includes(item.type)))
    return false;

  const keys = new Set(parseItemStatEntries(item.stat).map(({ key }) => key));

  return (
    (kind.stats ?? []).every((key) => keys.has(key)) &&
    !(kind.withoutStats ?? []).some((key) => keys.has(key))
  );
};

export const buildPool = (
  hits: readonly CatalogItemDto[],
  filters: BuildItemFilters,
  kind: BuildItemKind,
  slotId: BuildSlotId,
  level: number | null,
) => {
  const ids = candidateIds(filters);

  const allowed = withoutDominated(
    orderBy(
      hits.filter(
        (item) =>
          (!ids || ids.includes(item.id)) &&
          !isSkippedItem(item, filters) &&
          isOfKind(item, kind),
      ),
      [
        (item) => item.lvl,
        (item) => itemRarityRank(item.rarity),
        (item) => item.id,
      ],
      ["desc", "asc", "asc"],
    ),
    level,
  );

  if (ids || LEVELLESS_SLOTS.has(slotId))
    return allowed.slice(0, BUILD_ITEM_LIST_LIMIT);

  const shared = sharedByRarity(allowed);

  return shared.length > 0 ? shared : allowed.slice(0, UNRANKED_POOL_SIZE);
};

export type BuildPool = ReadonlyMap<BuildSlotId, readonly CatalogItemDto[]>;

export const hasBuildEquipment = (
  pool: BuildPool,
  worn: EquipmentSet["items"],
) =>
  pool.size === 0 ||
  BUILD_SLOTS.some((slot) => worn[slot] !== undefined) ||
  [...pool.values()].some((items) => items.length > 0);

const loadTier = async (
  queryClient: QueryClient,
  character: Pick<EquipmentSet, "profession" | "level">,
  slotId: BuildSlotId,
  filters: BuildItemFilters,
  tier: PoolTier,
  kind: BuildItemKind,
) => {
  const { hits } = await queryClient.fetchQuery(
    getGetItemsQueryOptions(
      buildPoolParams(character, slotId, filters, tier, kind),
    ),
  );

  return hits;
};

export const loadTrainingHand = (
  queryClient: QueryClient,
  character: Pick<EquipmentSet, "profession" | "level">,
  slot: "weapon" | "secondary",
  filters: BuildItemFilters,
  type: string,
) =>
  loadTier(queryClient, character, slot, filters, ANY_RARITY, {
    types: [type],
  });

const loadSlotHits = async (
  queryClient: QueryClient,
  character: Pick<EquipmentSet, "profession" | "level">,
  slotId: BuildSlotId,
  filters: BuildItemFilters,
  kind: BuildItemKind,
) => {
  const ids = candidateIds(filters);

  if (ids) {
    if (!ids.length) return [];

    return loadTier(
      queryClient,
      character,
      slotId,
      filters,
      {
        ids,
        rarities: filters.rarities,
        minLevel: LEVELLESS_SLOTS.has(slotId)
          ? undefined
          : (filters.minLevel ?? poolMinLevel(character.level) ?? undefined),
      },
      kind,
    );
  }

  const tiers = poolTiers(character.level, slotId, filters);

  const ranked = (
    await Promise.all(
      tiers.map((tier) =>
        loadTier(queryClient, character, slotId, filters, tier, kind),
      ),
    )
  ).flat();

  return LEVELLESS_SLOTS.has(slotId) ||
    filters.rarities.length > 0 ||
    ranked.some((item) => !isSkippedItem(item, filters) && isOfKind(item, kind))
    ? ranked
    : loadTier(
        queryClient,
        character,
        slotId,
        filters,
        {
          ...ANY_RARITY,
          minLevel: filters.minLevel ?? undefined,
        },
        kind,
      );
};

export const loadBuildPool = async (
  queryClient: QueryClient,
  character: Pick<EquipmentSet, "profession" | "level">,
  slots: readonly BuildSlotId[],
  filtersOf: SlotItemFilters,
  kinds: BuildItemKinds = {},
): Promise<BuildPool> =>
  new Map(
    await Promise.all(
      slots.map(async (slotId) => {
        const filters = filtersOf(slotId);
        const kind = kinds[slotId] ?? {};

        return [
          slotId,
          buildPool(
            await loadSlotHits(queryClient, character, slotId, filters, kind),
            filters,
            kind,
            slotId,
            character.level,
          ),
        ] as const;
      }),
    ),
  );
