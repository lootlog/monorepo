import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import {
  type BonusKey,
  bonusBudget,
  CREATED_ITEM_RARITIES,
  CREATED_ITEM_TYPES,
  type CreatedItem,
  createdItemStats,
  type CreatedItemType,
  DAMAGE_TYPES,
  findItemCreationIssues,
  ITEM_CREATION_ORIGINS,
  isBonusKey,
  LEGENDARY_BONUSES,
  NATIVE_RESISTANCES,
  spentBonuses,
} from "@lootlog/domain/item-creation";
import { readCreatedItemStat } from "@lootlog/domain/item-creation-reading";
import { Schema } from "effect";
import { FIRST_TEST_ITEM_ID } from "@/lib/catalog-links";
import { isCharacterLevel } from "@lootlog/domain/equipment-set";

export const TestItemId = Schema.Int.check(
  Schema.isGreaterThanOrEqualTo(FIRST_TEST_ITEM_ID),
);

const StoredCreatedItem = Schema.Struct({
  type: Schema.Literals(CREATED_ITEM_TYPES),
  rarity: Schema.Literals(CREATED_ITEM_RARITIES),
  level: Schema.Int,
  professions: Schema.String,
  origin: Schema.Literals(ITEM_CREATION_ORIGINS),
  nativeResistance: Schema.NullOr(Schema.Literals(NATIVE_RESISTANCES)),
  damageType: Schema.NullOr(Schema.Literals(DAMAGE_TYPES)),
  legendaryBonus: Schema.NullOr(Schema.Literals(LEGENDARY_BONUSES)),
  bonuses: Schema.Record(Schema.String, Schema.Int),
});

export const TestItem = Schema.Struct({
  id: TestItemId,
  name: Schema.String,
  icon: Schema.String,
  item: StoredCreatedItem,
  folder: Schema.optionalKey(Schema.String),
  allowNonstandard: Schema.optionalKey(Schema.Boolean),
  baseId: Schema.optionalKey(Schema.Int),
  updatedAt: Schema.String,
});

export type TestItem = typeof TestItem.Type;

export type TestItemDraft = {
  name: string;
  icon: string;
  item: CreatedItem;
  folder: string;
  allowNonstandard: boolean;
  baseId: number | null;
};

const PLACEHOLDER_ICON_FOLDERS: Record<CreatedItemType, string> = {
  ONE_HAND_WEAPON: "mie",
  TWO_HAND_WEAPON: "mie",
  ONE_AND_HALF_HAND_WEAPON: "mie",
  DISTANCE_WEAPON: "luk",
  HELP_WEAPON: "bro",
  WAND_WEAPON: "roz",
  ORB_WEAPON: "bro",
  ARMOR: "zbr",
  HELMET: "hel",
  BOOTS: "but",
  GLOVES: "rek",
  RING: "pie",
  NECKLACE: "nas",
  SHIELD: "tar",
  QUIVER: "arr",
};

export const EMPTY_TEST_ITEM_DRAFT: TestItemDraft = {
  name: "Testowy przedmiot",
  icon: "",
  folder: "",
  allowNonstandard: false,
  baseId: null,
  item: {
    type: "ONE_HAND_WEAPON",
    rarity: "COMMON",
    level: 100,
    professions: "",
    origin: "standard",
    nativeResistance: null,
    damageType: null,
    legendaryBonus: null,
    bonuses: {},
  },
};

export const testItemIcon = (icon: string, type: CreatedItemType) =>
  icon.trim() || `${PLACEHOLDER_ICON_FOLDERS[type]}/placeholder.gif`;

const knownBonuses = (
  bonuses: Readonly<Record<string, number>>,
): Partial<Record<BonusKey, number>> =>
  Object.fromEntries(
    Object.entries(bonuses).filter(
      ([key, amount]) => isBonusKey(key) && amount !== 0,
    ),
  );

const createdItemOf = (stored: TestItem): CreatedItem => ({
  ...stored.item,
  bonuses: knownBonuses(stored.item.bonuses),
});

export const draftOf = (stored: TestItem): TestItemDraft => ({
  name: stored.name,
  icon: stored.icon,
  item: createdItemOf(stored),
  folder: stored.folder ?? "",
  allowNonstandard: stored.allowNonstandard ?? false,
  baseId: stored.baseId ?? null,
});

export const withBonus = (
  item: CreatedItem,
  key: BonusKey,
  amount: number,
): CreatedItem => ({
  ...item,
  bonuses: knownBonuses({ ...item.bonuses, [key]: amount }),
});

export type TestItemDraftIssue = "name" | "lvl" | "nonstandard";

const isNonstandardItem = (item: CreatedItem) => {
  const issues = findItemCreationIssues(item);

  return issues.unspentBonuses < 0 || issues.outOfRange.length > 0;
};

export const findTestItemDraftIssues = (
  draft: TestItemDraft,
): ReadonlyArray<TestItemDraftIssue> => [
  ...(draft.name.trim() === "" ? (["name"] as const) : []),
  ...(isCharacterLevel(draft.item.level) ? [] : (["lvl"] as const)),
  ...(!draft.allowNonstandard && isNonstandardItem(draft.item)
    ? (["nonstandard"] as const)
    : []),
];

const isCreatedItemType = (
  type: string | null | undefined,
): type is CreatedItemType =>
  CREATED_ITEM_TYPES.some((known) => known === type);

export const isCreatableItem = (item: Pick<CatalogItemDtoOutput, "type">) =>
  isCreatedItemType(item.type);

const fittingOrigin = (item: CreatedItem) =>
  ITEM_CREATION_ORIGINS.find(
    (origin) => spentBonuses(item) <= bonusBudget({ ...item, origin }),
  ) ?? item.origin;

export type BaseItemDraft = {
  draft: TestItemDraft;
  unmatched: ReadonlyArray<string>;
};

export const draftFromCatalogItem = (
  base: CatalogItemDtoOutput,
): BaseItemDraft | undefined => {
  if (!isCreatedItemType(base.type)) return undefined;

  const read = readCreatedItemStat(base.stat, {
    ...EMPTY_TEST_ITEM_DRAFT.item,
    type: base.type,
    level: base.lvl,
  });

  const item = { ...read.item, origin: fittingOrigin(read.item) };

  return {
    draft: {
      name: base.name,
      icon: base.icon,
      folder: "",
      allowNonstandard: isNonstandardItem(item),
      baseId: base.id,
      item,
    },
    unmatched: read.unmatched,
  };
};

export const toCatalogItem = ({
  id,
  name,
  icon,
  item,
}: {
  id: number;
  name: string;
  icon: string;
  item: CreatedItem;
}): CatalogItemDtoOutput => ({
  id,
  name,
  icon: testItemIcon(icon, item.type),
  stat: createdItemStats(item),
  lvl: item.level,
  rarity: item.rarity,
  type: item.type,
  droppedBy: [],
  revisions: [],
  elasticLevel: false,
  event: false,
  retired: false,
});

export const testItemCatalogItem = (stored: TestItem) =>
  toCatalogItem({ ...stored, item: createdItemOf(stored) });

export const nextTestItemId = (
  items: ReadonlyArray<Pick<TestItem, "id">>,
  now: number,
) =>
  Math.max(
    FIRST_TEST_ITEM_ID + Math.floor(now / 1000),
    ...items.map((item) => item.id + 1),
  );

export const testItemFolders = (items: ReadonlyArray<TestItem>) =>
  [...new Set(items.flatMap(({ folder }) => (folder ? [folder] : [])))].sort(
    (a, b) => a.localeCompare(b, "pl"),
  );
