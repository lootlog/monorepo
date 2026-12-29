import { clamp } from "es-toolkit";
import {
  hasItemStat,
  itemStatValue,
  parseItemStatEntries,
} from "./item-stat.js";
import {
  itemClassPower,
  itemRarityFactor,
  levelPower,
  rarityPower,
  WEAPON_TYPES,
} from "./item-power.js";
import { hasSocket, type SocketBonus, socketItemStat } from "./item-socket.js";
import {
  defenseScale,
  HP_BASE,
  hpPerBonus,
  isResourceDrainKey,
  RESOURCE_DRAIN_CHANCE,
  RESOURCE_DRAINS,
  type ResourceDrainKey,
  itemAtLevel,
  type ScalableItem,
  scaleStats,
  scaleValue,
  statRules,
} from "./item-level-scaling.js";

export const UPGRADE_LEVELS = [0, 1, 2, 3, 4, 5] as const;

export type UpgradeLevel = (typeof UPGRADE_LEVELS)[number];

export const isUpgradeLevel = (value: number): value is UpgradeLevel =>
  UPGRADE_LEVELS.some((level) => level === value);

const MIN_UPGRADE_ITEM_LEVEL = 20;

export const upgradedItemLevel = (level: number, upgrade: UpgradeLevel) =>
  level + Math.round(level * 0.03) * upgrade;

export type ItemUpgrade = {
  reforge?: number;
  level: UpgradeLevel;
  bonus?: UpgradeBonusKey;
  symbol?: SocketBonus;
};

export const NO_UPGRADE: ItemUpgrade = { level: 0 };

export const withUpgradeLevel = (
  upgrade: ItemUpgrade,
  level: UpgradeLevel,
): ItemUpgrade => ({
  ...upgrade,
  level,
  bonus: level === MAX_UPGRADE_LEVEL ? upgrade.bonus : undefined,
});

export const withUpgradeBonus = (
  upgrade: ItemUpgrade,
  bonus: UpgradeBonusKey | undefined,
): ItemUpgrade =>
  bonus
    ? { ...upgrade, level: MAX_UPGRADE_LEVEL, bonus }
    : { ...upgrade, bonus: undefined };

export const MAX_UPGRADE_LEVEL = 5;

export const itemStatUpgradeLevel = (stat: string) =>
  Number(itemStatValue(stat, "enhancement_upgrade_lvl") ?? 0);

const EQUIPMENT_TYPES = new Set([
  ...WEAPON_TYPES,
  "QUIVER",
  "ARMOR",
  "HELMET",
  "GLOVES",
  "BOOTS",
  "SHIELD",
  "RING",
  "NECKLACE",
]);

export const isUpgradable = (item: ScalableItem) =>
  EQUIPMENT_TYPES.has(item.type ?? "") &&
  item.lvl >= MIN_UPGRADE_ITEM_LEVEL &&
  !hasItemStat(item.stat, "cursed") &&
  !hasItemStat(item.stat, "expire_duration");

const replaceEntry = (
  entries: ReadonlyArray<string>,
  index: number,
  entry: string,
) =>
  index === -1
    ? [...entries, entry]
    : entries.map((current, entryIndex) =>
        entryIndex === index ? entry : current,
      );

const addResourceDrainBonus = (
  entries: ReadonlyArray<string>,
  key: ResourceDrainKey,
  toLevel: number,
) => {
  const prefix = `${key}=`;
  const index = entries.findIndex((entry) => entry.startsWith(prefix));

  const [currentChance = 0] = (entries[index]?.slice(prefix.length) ?? "")
    .split(",")
    .map(Number);

  const chance = Math.min(100, currentChance + RESOURCE_DRAIN_CHANCE);
  const value = Math.round(RESOURCE_DRAINS[key](toLevel));

  return {
    entries: replaceEntry(entries, index, `${prefix}${chance},${value}`),
    added: [chance - currentChance, value],
  };
};

const addUpgradeBonus = (
  entries: ReadonlyArray<string>,
  key: UpgradeBonusKey,
  item: ScalableItem,
  toLevel: number,
) => {
  if (isResourceDrainKey(key)) {
    return addResourceDrainBonus(entries, key, toLevel);
  }

  const formula = BONUS_VALUES[key];
  const perBonus = formula.perBonus(bonusContext(item, toLevel));
  const prefix = `${key}=`;
  const index = entries.findIndex((entry) => entry.startsWith(prefix));

  const current =
    index === -1 ? undefined : entries[index]?.slice(prefix.length);

  if (current === undefined) {
    const value = Math.round(formula.base + perBonus);

    return { entries: [...entries, `${prefix}${value}`], added: [value] };
  }

  const scale = statRules(item.rarity, item.type).get(key)?.[0];

  const baseValue = itemStatValue(item.stat, key);

  const defense = defenseScale(item, key, Number(baseValue));

  const next = defense
    ? String(defense(toLevel, 1))
    : scale && AMOUNT_SCALED_BONUSES.has(key)
      ? scaleValue(current, scale, toLevel, toLevel, 1)
      : String(Math.round(Number(current) + perBonus));

  return {
    entries: replaceEntry(entries, index, `${prefix}${next}`),
    added: [Number(next) - Number(current)],
  };
};

const upgradeLevelStat = (item: ScalableItem, upgrade: ItemUpgrade) => {
  if (upgrade.level === 0 || !isUpgradable(item)) return item.stat;

  const toLevel = upgradedItemLevel(item.lvl, upgrade.level);
  const entries = scaleStats(item, toLevel);
  const level = `enhancement_upgrade_lvl=${upgrade.level}`;

  const bonus =
    upgrade.level === MAX_UPGRADE_LEVEL && upgrade.bonus
      ? upgrade.bonus
      : undefined;

  if (!bonus || !bonusPool(item)?.includes(bonus)) {
    return [...entries, level].join(";");
  }

  const upgraded = addUpgradeBonus(entries, bonus, item, toLevel);

  return [
    ...upgraded.entries,
    level,
    `bonus=${[bonus, ...upgraded.added].join(",")}`,
  ].join(";");
};

export const itemReforges = (item: Pick<ScalableItem, "stat">) => {
  const reforges = Number(itemStatValue(item.stat, "lvlupgs") ?? 0);

  return Number.isSafeInteger(reforges) && reforges > 0 ? reforges : 0;
};

const fittingReforge = (
  item: Pick<ScalableItem, "stat">,
  reforge: number | undefined,
) => clamp(Math.trunc(reforge ?? 0), 0, itemReforges(item));

export const reforgeItem = <Item extends ScalableItem>(
  item: Item,
  reforge: number | undefined,
): Item => {
  const done = fittingReforge(item, reforge);

  if (done === 0) return item;

  const reforged = itemAtLevel(item, item.lvl + done);
  const left = itemReforges(item) - done;

  return {
    ...reforged,
    stat: parseItemStatEntries(reforged.stat)
      .flatMap(({ key, value }) => {
        if (key === "lvlupgs") return left > 0 ? [`lvlupgs=${left}`] : [];

        if (key === "lvlnext") {
          return left > 0 ? [`lvlnext=${reforged.lvl + 1}`] : [];
        }

        if (key === "lvlupgcost" && left === 0) return [];

        return [value === true ? key : `${key}=${value}`];
      })
      .join(";"),
  };
};

export const upgradeItemStat = (item: ScalableItem, upgrade: ItemUpgrade) => {
  const reforged = reforgeItem(item, upgrade.reforge);
  const upgraded = upgradeLevelStat(reforged, upgrade);
  const { symbol } = upgrade;

  return symbol && hasSocket(reforged)
    ? socketItemStat(
        upgraded,
        symbol,
        upgradedItemLevel(
          reforged.lvl,
          isUpgradable(reforged) ? upgrade.level : 0,
        ),
      )
    : upgraded;
};

export const isCrafted = (upgrade: ItemUpgrade) =>
  (upgrade.reforge ?? 0) > 0 ||
  upgrade.level > 0 ||
  upgrade.symbol !== undefined;

export const isSameUpgrade = (a: ItemUpgrade, b: ItemUpgrade) =>
  (a.reforge ?? 0) === (b.reforge ?? 0) &&
  a.level === b.level &&
  a.bonus === b.bonus &&
  a.symbol === b.symbol;

const UPGRADE_BONUS_KEYS = [
  "da",
  "di",
  "ds",
  "dz",
  "sa",
  "crit",
  "acdmg",
  "resdmg",
  "enfatig",
  "manafatig",
  "abdest",
  "ac",
  "resfire",
  "resfrost",
  "reslight",
  "act",
  "hp",
  "blok",
  "absorb",
  "absorbm",
  "evade",
  "energybon",
  "manabon",
  "critval",
  "critmval",
  "lowcrit",
  "heal",
  "slow",
  "lowevade",
] as const;

export type UpgradeBonusKey = (typeof UPGRADE_BONUS_KEYS)[number];

export const isUpgradeBonusKey = (value: string): value is UpgradeBonusKey =>
  UPGRADE_BONUS_KEYS.some((key) => key === value);

export const UPGRADE_BONUS_GROUP_POWER = [10, 5, 1] as const;

const ATTRIBUTES = ["da", "di", "ds", "dz"] as const;

const BONUS_POOLS: ReadonlyArray<{
  types: ReadonlySet<string>;
  groups: readonly [
    ReadonlyArray<UpgradeBonusKey>,
    ReadonlyArray<UpgradeBonusKey>,
    ReadonlyArray<UpgradeBonusKey>,
  ];
}> = [
  {
    types: new Set([...WEAPON_TYPES, "QUIVER"]),
    groups: [
      ATTRIBUTES,
      ["sa", "crit"],
      ["acdmg", "resdmg", "enfatig", "manafatig", "abdest"],
    ],
  },
  {
    types: new Set(["ARMOR", "HELMET", "GLOVES", "BOOTS", "SHIELD"]),
    groups: [
      ATTRIBUTES,
      ["ac", "resfire", "resfrost", "reslight", "act"],
      ["hp", "blok", "absorb", "absorbm", "evade"],
    ],
  },
  {
    types: new Set(["RING", "NECKLACE"]),
    groups: [
      ATTRIBUTES,
      ["energybon", "manabon", "critval", "critmval", "lowcrit"],
      ["heal", "slow", "lowevade"],
    ],
  },
];

const ABSORB_DESTRUCTION_SHARE = new Map(
  Object.entries({
    ONE_AND_HALF_HAND_WEAPON: 0.33,
    TWO_HAND_WEAPON: 0.36,
    HELP_WEAPON: 0.24,
    ORB_WEAPON: 0.21,
  }),
);

export type BonusContext = {
  level: number;
  levelPower: number;
  rarityPower: number;
  classPower: number;
  type: string;
};

type ValuedUpgradeBonusKey = Exclude<UpgradeBonusKey, ResourceDrainKey>;

const BONUS_VALUES: Record<
  ValuedUpgradeBonusKey,
  { base: number; perBonus: (context: BonusContext) => number }
> = {
  da: { base: 8, perBonus: ({ level }) => 0.25 * level },
  ds: { base: 4, perBonus: ({ level }) => (5 * level) / 9 },
  dz: { base: 4, perBonus: ({ level }) => (5 * level) / 9 },
  di: { base: 4, perBonus: ({ level }) => (5 * level) / 9 },
  sa: { base: 8, perBonus: ({ level }) => 0.25 * level },
  slow: { base: 8, perBonus: ({ level }) => (2 * level) / 7 },
  crit: { base: 0, perBonus: () => 1 },
  resdmg: { base: 0, perBonus: () => 1 },
  acdmg: {
    base: 1,
    perBonus: ({ levelPower, type }) =>
      ((WEAPON_TYPES.has(type) ? 1 : 0.75) * levelPower) / 50,
  },
  abdest: {
    base: 0,
    perBonus: ({ levelPower, rarityPower, type }) =>
      (ABSORB_DESTRUCTION_SHARE.get(type) ?? 0.3) * (rarityPower + levelPower),
  },
  ac: {
    base: 0,
    perBonus: ({ levelPower, classPower }) => 0.15 * levelPower * classPower,
  },
  resfire: { base: 0, perBonus: () => 3 },
  resfrost: { base: 0, perBonus: () => 3 },
  reslight: { base: 0, perBonus: () => 3 },
  act: { base: 0, perBonus: () => 5 },
  hp: {
    base: HP_BASE,
    perBonus: ({ level, classPower }) => hpPerBonus(level, classPower),
  },
  blok: { base: 0, perBonus: ({ level }) => (3 * level) / 20 },
  absorb: {
    base: 0,
    perBonus: ({ levelPower, classPower }) => 0.6 * levelPower * classPower,
  },
  absorbm: {
    base: 0,
    perBonus: ({ levelPower, classPower }) => 0.6 * levelPower * classPower,
  },
  evade: { base: 0, perBonus: ({ level }) => level / 10 },
  lowevade: { base: 0, perBonus: ({ level }) => level / 10 },
  energybon: { base: 0, perBonus: ({ level }) => 10 + level / 15 },
  manabon: { base: 5, perBonus: ({ level }) => level / 4 },
  critval: { base: 0, perBonus: () => 6 },
  critmval: { base: 0, perBonus: () => 6 },
  lowcrit: { base: 0, perBonus: () => 2 },
  heal: {
    base: 8,
    perBonus: ({ level, levelPower, classPower }) =>
      0.8 * level + 0.2 * levelPower * classPower,
  },
};

const AMOUNT_SCALED_BONUSES: ReadonlySet<ValuedUpgradeBonusKey> = new Set([
  "da",
  "ds",
  "dz",
  "di",
  "sa",
  "slow",
  "acdmg",
  "hp",
  "blok",
  "evade",
  "lowevade",
  "energybon",
  "manabon",
  "heal",
]);

export const bonusValue = (
  key: ValuedUpgradeBonusKey,
  amount: number,
  context: BonusContext,
) => {
  const { base, perBonus } = BONUS_VALUES[key];

  return base + amount * perBonus(context);
};

const bonusContext = (item: ScalableItem, level: number): BonusContext => ({
  level,
  levelPower: levelPower(level),
  rarityPower: rarityPower(level, itemRarityFactor(item.rarity)),
  classPower: itemClassPower(item.type),
  type: item.type ?? "",
});

export const bonusPool = (item: ScalableItem) =>
  BONUS_POOLS.find(({ types }) => types.has(item.type ?? ""))?.groups.flat();

export type UpgradeBonusOption = {
  key: UpgradeBonusKey;
  group: number;
  value: ReadonlyArray<number>;
  offerChance: number;
};

const offerChances = (powers: ReadonlyArray<number>, draws: number) => {
  const chances = powers.map(() => 0);

  const draw = (taken: ReadonlySet<number>, chance: number, left: number) => {
    if (left === 0 || chance === 0) return;

    const remaining = powers.reduce(
      (sum, power, index) => (taken.has(index) ? sum : sum + power),
      0,
    );

    powers.forEach((power, index) => {
      if (taken.has(index) || remaining === 0) return;

      const drawn = (chance * power) / remaining;

      chances[index] = (chances[index] ?? 0) + drawn;
      draw(new Set([...taken, index]), drawn, left - 1);
    });
  };

  draw(new Set(), 1, draws);

  return chances;
};

const OFFERED_BONUSES = 3;

const offeredBonuses = (item: ScalableItem) => {
  const pool = BONUS_POOLS.find(({ types }) => types.has(item.type ?? ""));

  if (!pool || !isUpgradable(item)) return [];

  const bonuses = pool.groups.flatMap((keys, group) =>
    keys.map((key) => ({ key, group })),
  );

  const chances = offerChances(
    bonuses.map(({ group }) => UPGRADE_BONUS_GROUP_POWER[group] ?? 0),
    OFFERED_BONUSES,
  );

  return bonuses.map(({ key, group }, index) => ({
    key,
    group,
    offerChance: chances[index] ?? 0,
  }));
};

export const upgradeBonusOfferChance = (
  item: ScalableItem,
  bonus: UpgradeBonusKey,
) => offeredBonuses(item).find(({ key }) => key === bonus)?.offerChance;

export const upgradeBonusOptions = (
  item: ScalableItem,
): UpgradeBonusOption[] => {
  const bonuses = offeredBonuses(item);

  if (bonuses.length === 0) return [];

  const level = upgradedItemLevel(item.lvl, MAX_UPGRADE_LEVEL);
  const entries = scaleStats(item, level);

  return bonuses.map((bonus) => ({
    ...bonus,
    value: addUpgradeBonus(entries, bonus.key, item, level).added,
  }));
};
