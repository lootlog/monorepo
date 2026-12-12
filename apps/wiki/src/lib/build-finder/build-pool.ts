import type { QueryClient } from "@tanstack/react-query";
import {
  type CatalogControllerGetItemsParams,
  type CatalogItemDtoOutput,
  getCatalogControllerGetItemsQueryOptions,
} from "@lootlog/client/catalog";
import { itemForCharacter } from "@lootlog/domain/elastic-level";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import type { EquipmentSlotId } from "@lootlog/domain/equipment-slots";
import { parseItemStatEntries } from "@lootlog/domain/item-stat";
import { reforgeItem } from "@lootlog/domain/item-upgrade";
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

export type BuildItemFilters = {
  readonly withoutEvents: boolean;
  readonly excludedSources: readonly string[];
  readonly rarities: readonly string[];
};

const CATALOG_PAGE = 96;

const POOL_SIZE = 24;

const LEVELLESS_SLOTS: ReadonlySet<BuildSlotId> = new Set(["blessing"]);

const buildPoolParams = (
  character: Pick<EquipmentSet, "profession" | "level">,
  slotId: BuildSlotId,
  filters: BuildItemFilters,
): CatalogControllerGetItemsParams => ({
  ...toCatalogParams({
    ...EMPTY_ITEMS_SEARCH,
    scope: "equipment",
    slot: slotId,
    professions: character.profession ?? "",
    maxLevel: LEVELLESS_SLOTS.has(slotId)
      ? undefined
      : (character.level ?? undefined),
    rarities: LEVELLESS_SLOTS.has(slotId) ? "" : filters.rarities.join(","),
    events: filters.withoutEvents ? "exclude" : "",
    sort: "lvl:desc",
  }),
  limit: CATALOG_PAGE,
});

const LEVEL_STAT_KEYS: ReadonlySet<string> = new Set([
  "lvl",
  "lvlnext",
  "lvlupgs",
  "lvlupgcost",
]);

const builtStats = (item: CatalogItemDtoOutput, level: number | null) => {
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
  items: readonly CatalogItemDtoOutput[],
  level: number | null,
) => {
  const stats = new Map(items.map((item) => [item, builtStats(item, level)]));

  const dominates = (
    better: CatalogItemDtoOutput,
    worse: CatalogItemDtoOutput,
  ) => {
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

const buildPool = (
  hits: readonly CatalogItemDtoOutput[],
  { excludedSources }: BuildItemFilters,
  slotId: BuildSlotId,
  level: number | null,
) =>
  withoutDominated(
    hits.filter(
      (item) =>
        !item.droppedBy.some(
          (source) =>
            source.type !== null && excludedSources.includes(source.type),
        ),
    ),
    level,
  ).slice(0, LEVELLESS_SLOTS.has(slotId) ? CATALOG_PAGE : POOL_SIZE);

export type BuildPool = ReadonlyMap<
  BuildSlotId,
  readonly CatalogItemDtoOutput[]
>;

export const loadBuildPool = async (
  queryClient: QueryClient,
  character: Pick<EquipmentSet, "profession" | "level">,
  slots: readonly BuildSlotId[],
  filters: BuildItemFilters,
): Promise<BuildPool> =>
  new Map(
    await Promise.all(
      slots.map(async (slotId) => {
        const { hits } = await queryClient.fetchQuery(
          getCatalogControllerGetItemsQueryOptions(
            buildPoolParams(character, slotId, filters),
          ),
        );

        return [
          slotId,
          buildPool(hits, filters, slotId, character.level),
        ] as const;
      }),
    ),
  );
