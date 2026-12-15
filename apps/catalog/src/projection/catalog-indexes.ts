import type { IndexSettings } from "@lootlog/meilisearch/index-settings";
import { classifyItemCategory } from "@lootlog/domain/item-type";
import {
  getNpcTypeStrengthRank,
  npcIconDirectory,
} from "@lootlog/domain/npc-type";
import { foldText } from "@lootlog/domain/text-fold";
import {
  classifyItem,
  itemClassificationKey,
  type ItemClassifications,
} from "#src/items/item-classification";

export const ITEMS_INDEX = "catalog_items";

export const NPCS_INDEX = "catalog_npcs";

type CatalogEntry = {
  readonly id?: unknown;
  readonly gameVersion?: unknown;
  readonly name?: unknown;
  readonly icon?: unknown;
  readonly monsterKey?: unknown;
  readonly firstSeenAt?: unknown;
  readonly type?: unknown;
  readonly stat?: unknown;
};

export type MonsterFirstSeen = ReadonlyMap<string, number>;

type CatalogIndex<Context> = {
  readonly settings: IndexSettings;
  readonly toDocuments: (
    entries: ReadonlyArray<CatalogEntry>,
    context: Context,
  ) => CatalogEntry[];
};

export const earliestSeenByMonster = (
  entries: ReadonlyArray<CatalogEntry>,
): MonsterFirstSeen => {
  const earliest = new Map<string, number>();

  for (const { monsterKey, firstSeenAt } of entries) {
    const seenAt = Number(firstSeenAt ?? Number.NaN);
    const key = String(monsterKey ?? "");

    if (Number.isFinite(seenAt)) {
      earliest.set(key, Math.min(earliest.get(key) ?? seenAt, seenAt));
    }
  }

  return earliest;
};

const foldedNameOf = (entry: CatalogEntry) =>
  foldText(String(entry.name ?? ""));

const toNpcIndexDocuments = (
  entries: ReadonlyArray<CatalogEntry>,
  monsterFirstSeen: MonsterFirstSeen,
) =>
  entries.map((entry) => ({
    ...entry,
    foldedName: foldedNameOf(entry),
    iconDirectory: npcIconDirectory(String(entry.icon ?? "")),
    typeStrength: getNpcTypeStrengthRank(
      entry.type === null || entry.type === undefined
        ? null
        : String(entry.type),
    ),
    monsterFirstSeenAt:
      monsterFirstSeen.get(String(entry.monsterKey ?? "")) ?? null,
  }));

const toItemIndexDocuments = (
  entries: ReadonlyArray<CatalogEntry>,
  classifications: ItemClassifications,
) =>
  entries.map((entry) => ({
    ...entry,
    foldedName: foldedNameOf(entry),
    category: classifyItemCategory({
      type:
        entry.type === null || entry.type === undefined
          ? null
          : String(entry.type),
      stat: String(entry.stat ?? ""),
    }),
    ...classifyItem(
      String(entry.stat ?? ""),
      classifications.get(
        itemClassificationKey({
          gameVersion: String(entry.gameVersion ?? ""),
          id: Number(entry.id),
        }),
      ),
    ),
  }));

export const catalogIndexes = {
  [NPCS_INDEX]: {
    toDocuments: toNpcIndexDocuments,
    settings: {
      filterableAttributes: [
        "id",
        "type",
        "lvl",
        "iconDirectory",
        "monsterFirstSeenAt",
        "monsterKey",
        "gameVersion",
        "current",
      ],
      searchableAttributes: ["foldedName", "name"],
      sortableAttributes: ["lvl", "name", "monsterFirstSeenAt", "typeStrength"],
    },
  },
  [ITEMS_INDEX]: {
    toDocuments: toItemIndexDocuments,
    settings: {
      filterableAttributes: [
        "id",
        "gameVersion",
        "type",
        "category",
        "rarity",
        "lvl",
        "elasticLevel",
        "requiredProfessions",
        "statsKeys",
        "legendaryBonus",
        "eventSlugs",
        "event",
        "retired",
        "droppedByKeys",
        "droppedByMonsterKeys",
        "droppedByTypes",
      ],
      searchableAttributes: ["foldedName", "name"],
      sortableAttributes: [
        "id",
        "name",
        "lvl",
        "firstSeenAt",
        "attackSpeed",
        "upgradedAttackSpeed",
        "changedOn",
      ],
      distinctAttribute: "id",
      faceting: {
        maxValuesPerFacet: 1000,
        sortFacetValuesBy: { "*": "alpha" },
      },
    },
  },
} satisfies {
  readonly [NPCS_INDEX]: CatalogIndex<MonsterFirstSeen>;
  readonly [ITEMS_INDEX]: CatalogIndex<ItemClassifications>;
};

export const catalogIndexSettings = Object.fromEntries(
  Object.entries(catalogIndexes).map(([name, { settings }]) => [
    name,
    settings,
  ]),
);
