import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { hasItemStat } from "@lootlog/domain/item-stat";
import type { ItemSearchParams } from "@/lib/catalog-page-queries";
import { matchesAllWords } from "@/lib/highlight-segments";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { findRequiredProfessions } from "@/lib/item-options";
import { findLegendaryBonus } from "@/lib/legendary-bonuses";

const includesWhenListed = (
  listed: readonly string[] | undefined,
  value: string | null | undefined,
) =>
  !listed?.length ||
  (value !== null && value !== undefined && listed.includes(value));

const usableBy = (stat: string, professions: readonly string[] | undefined) => {
  if (!professions?.length) return true;

  const required = findRequiredProfessions(stat);
  const usable = required.length > 0 ? required : PROFESSION_SHORTNAMES;

  return usable.some((profession) => professions.includes(profession));
};

const asksForGameOrigin = (params: ItemSearchParams) =>
  params.eventItems === "only" ||
  params.retiredItems === "only" ||
  Boolean(params.dropSourceTypes?.length) ||
  params.availableSince !== undefined;

const matchesCreatorItem = (
  item: CatalogItemDtoOutput,
  params: ItemSearchParams,
) =>
  includesWhenListed(params.categories, "equipment") &&
  includesWhenListed(params.types, item.type) &&
  includesWhenListed(params.rarities, item.rarity) &&
  includesWhenListed(
    params.legendaryBonuses,
    findLegendaryBonus(item.stat)?.name,
  ) &&
  usableBy(item.stat, params.professions) &&
  item.lvl >= (params.minLevel ?? 0) &&
  item.lvl <= (params.maxLevel ?? Number.POSITIVE_INFINITY) &&
  (params.statKeys ?? []).every((key) => hasItemStat(item.stat, key)) &&
  !(params.excludedStatKeys ?? []).some((key) => hasItemStat(item.stat, key)) &&
  !asksForGameOrigin(params) &&
  matchesAllWords(item.name, params.search ?? "");

const byName = (a: CatalogItemDtoOutput, b: CatalogItemDtoOutput) =>
  a.name.localeCompare(b.name, "pl");

const CREATOR_ITEM_ORDER: Partial<
  Record<
    NonNullable<ItemSearchParams["sort"]>,
    (a: CatalogItemDtoOutput, b: CatalogItemDtoOutput) => number
  >
> = {
  "lvl:asc": (a, b) => a.lvl - b.lvl || byName(a, b),
  "name:asc": byName,
  "name:desc": (a, b) => byName(b, a),
};

const byLevelDescending = (a: CatalogItemDtoOutput, b: CatalogItemDtoOutput) =>
  b.lvl - a.lvl || byName(a, b);

export const creatorItemsMatching = (
  items: readonly CatalogItemDtoOutput[],
  params: ItemSearchParams,
) =>
  items
    .filter((item) => matchesCreatorItem(item, params))
    .sort(
      (params.sort && CREATOR_ITEM_ORDER[params.sort]) ?? byLevelDescending,
    );
