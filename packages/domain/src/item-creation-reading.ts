import { canonicalProfessions } from "./profession.js";
import { minBy, range, sortBy } from "es-toolkit";
import {
  CREATED_ITEM_RARITIES,
  CREATED_ITEM_RARITY_STAT,
  type BonusKey,
  type CreatedItem,
  createdItemStats,
  DAMAGE_TYPES,
  hasNativeDefence,
  isBonusKey,
  LEGENDARY_BONUSES,
  type LegendaryBonus,
  NATIVE_RESISTANCES,
  type NativeResistance,
} from "./item-creation.js";
import { parseItemStatEntries } from "./item-stat.js";

const isLegendaryBonus = (value: string): value is LegendaryBonus =>
  LEGENDARY_BONUSES.some((bonus) => bonus === value);

const RARITY_BY_STAT = new Map(
  CREATED_ITEM_RARITIES.map(
    (rarity) => [CREATED_ITEM_RARITY_STAT[rarity], rarity] as const,
  ),
);

const AMOUNTS = range(-5, 11);

const BOOSTS = sortBy(
  range(-1, 2).flatMap((raritymod) =>
    range(0, 3).flatMap((attackup) =>
      range(0, 3).map((armorup) => ({ raritymod, attackup, armorup })),
    ),
  ),
  [
    ({ raritymod, attackup, armorup }) =>
      Math.abs(raritymod) + attackup + armorup,
  ],
);

const ITEM_OWNED_STAT_KEYS: ReadonlySet<string> = new Set([
  "rarity",
  "reqp",
  "lvl",
  "legbon",
]);

export type ReadItemStat = {
  item: CreatedItem;
  unmatched: ReadonlyArray<string>;
};

const statEntryMap = (stat: string) =>
  new Map(
    parseItemStatEntries(stat).map(
      ({ key, value }) => [key, value === true ? "" : value] as const,
    ),
  );

const withAmount = (item: CreatedItem, key: BonusKey, amount: number) => ({
  ...item,
  bonuses: { ...item.bonuses, [key]: amount },
});

const fitBonuses = (item: CreatedItem, target: ReadonlyMap<string, string>) => {
  let fitted = item;
  const unmatched: string[] = [];

  for (const [key, value] of target) {
    if (ITEM_OWNED_STAT_KEYS.has(key)) continue;

    const valueAt = (candidate: CreatedItem) =>
      statEntryMap(createdItemStats(candidate)).get(key);

    if (valueAt(fitted) === value) continue;

    const amount = isBonusKey(key)
      ? AMOUNTS.find((candidate) =>
          candidate === 0
            ? false
            : valueAt(withAmount(fitted, key, candidate)) === value,
        )
      : undefined;

    if (amount === undefined || !isBonusKey(key)) {
      unmatched.push(key);
    } else {
      fitted = withAmount(fitted, key, amount);
    }
  }

  const extra = [...statEntryMap(createdItemStats(fitted)).keys()].filter(
    (key) => !target.has(key),
  );

  return { item: fitted, unmatched, misses: unmatched.length + extra.length };
};

export const readCreatedItemStat = (
  stat: string,
  base: CreatedItem,
): ReadItemStat => {
  const target = statEntryMap(stat);
  const legendaryBonus = target.get("legbon")?.split(",")[0] ?? "";
  const level = Number(target.get("lvl"));

  const item: CreatedItem = {
    ...base,
    level: Number.isInteger(level) && level > 0 ? level : base.level,
    rarity: RARITY_BY_STAT.get(target.get("rarity") ?? "") ?? base.rarity,
    professions: canonicalProfessions(target.get("reqp") ?? ""),
    damageType: DAMAGE_TYPES.find((type) => target.has(type)) ?? null,
    legendaryBonus: isLegendaryBonus(legendaryBonus) ? legendaryBonus : null,
    nativeResistance: null,
    bonuses: {},
  };

  const resistances: ReadonlyArray<NativeResistance | null> = hasNativeDefence(
    item.type,
  )
    ? [null, ...NATIVE_RESISTANCES]
    : [null];

  const candidates = BOOSTS.flatMap(({ raritymod, attackup, armorup }) =>
    resistances.map((nativeResistance) =>
      fitBonuses(
        {
          ...item,
          nativeResistance,
          bonuses: Object.fromEntries(
            Object.entries({ raritymod, attackup, armorup }).filter(
              ([, amount]) => amount !== 0,
            ),
          ),
        },
        target,
      ),
    ),
  );

  const best = minBy(candidates, ({ misses }) => misses);

  return best
    ? { item: best.item, unmatched: best.unmatched }
    : { item, unmatched: [...target.keys()] };
};
