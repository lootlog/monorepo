import { minBy, range } from "es-toolkit";
import {
  itemStatValue,
  type ItemStatEntry,
  parseItemStatEntries,
} from "./item-stat.js";
import {
  itemClassPower,
  itemRarityFactor,
  levelPower,
  rarityPower,
  WEAPON_TYPES,
} from "./item-power.js";

export const HP_BASE = 3.08 * 8;

export const RESOURCE_DRAIN_CHANCE = 40;

export const RESOURCE_DRAINS = {
  enfatig: (level: number) => 2 + 0.04 * level,
  manafatig: (level: number) => 6 + 0.08 * level,
} as const;

export type ResourceDrainKey = keyof typeof RESOURCE_DRAINS;

export const isResourceDrainKey = (key: string): key is ResourceDrainKey =>
  key in RESOURCE_DRAINS;

export const resourceDrainChance = (amount: number) =>
  Math.min(100, RESOURCE_DRAIN_CHANCE * amount);

export const hpPerBonus = (level: number, classPower: number) =>
  3.08 * (level + 0.2 * levelPower(level) * classPower);

type Scale = {
  base: number;
  growth: (level: number) => number;
  amounts?: ReadonlyArray<number>;
  decimals?: number;
};

const WEAPON_FACTORS = [
  0.3378, 0.2646, 0.0876, 0.0797, 0.2869, 0.1594, 0.1435, 0.5578, 0.4606, 0.153,
  0.4876, 0.239, 0.2152, 0.2391, 0.3984, 0.3267, 0.1084, 0.4016, 0.2072, 0.1865,
  0.4303, 0.2901, 0.1036, 0.1116, 0.2231, 0.2263, 0.204, 0.2258, 0.2406, 0.1897,
  0.0367, 0.0335, 0.3188, 0.2709, 0.3652, 0.1514, 0.1355, 0.1528, 0.0303,
  0.0271, 0.0478, 0.043,
];

const DAMAGE_SPREADS = [0.8, 0.9, 1, 1.1, 1.2];

const ABSORB_DESTRUCTION_SHARES = [0.33, 0.36, 0.24, 0.21, 0.12, 0.3];

const POWER_AMOUNTS = [
  ...WEAPON_FACTORS.flatMap((factor) =>
    DAMAGE_SPREADS.map((spread) => 8 * factor * spread),
  ),
  ...ABSORB_DESTRUCTION_SHARES,
];

export const statRules = (rarity: string | null, type: string | null) => {
  const factor = itemRarityFactor(rarity);
  const classPower = itemClassPower(type);

  const power: Scale = {
    base: 0,
    growth: (level) => rarityPower(level, factor) + levelPower(level),
    amounts: POWER_AMOUNTS,
  };

  const linear = (base: number, perLevel: number): Scale => ({
    base,
    growth: (level) => perLevel * level,
  });

  const isWeapon = WEAPON_TYPES.has(type ?? "");

  return new Map<string, ReadonlyArray<Scale | null>>(
    Object.entries({
      dmg: [power],
      pdmg: [power],
      fire: [power],
      light: [power],
      frost: [linear(0, 1), power],
      poison: [linear(0, 1), power],
      wound: [null, power],
      ac: [power],
      absorb: [power],
      absorbm: [power],
      abdest: [power],
      acdmg: [
        type === "QUIVER"
          ? { base: 0, growth: (level) => 0.04 * levelPower(level) }
          : {
              base: 1,
              growth: (level) =>
                ((isWeapon ? 1 : 0.75) * levelPower(level)) / 50,
            },
      ],
      da: [linear(8, 0.25)],
      ds: [linear(4, 5 / 9)],
      dz: [linear(4, 5 / 9)],
      di: [linear(4, 5 / 9)],
      sa: [linear(8, 0.25)],
      slow: [linear(8, 2 / 7)],
      hp: [
        {
          base: HP_BASE,
          growth: (level) => hpPerBonus(level, classPower),
        },
      ],
      heal: [
        {
          base: 8,
          growth: (level) => 0.8 * level + 0.2 * levelPower(level) * classPower,
        },
      ],
      adest: [
        {
          base: 4,
          growth: (level) => 0.5 * level + 0.1 * levelPower(level) * classPower,
        },
      ],
      blok: [linear(0, 3 / 20)],
      evade: [linear(0, 1 / 10)],
      lowevade: [linear(0, 1 / 10)],
      hpbon: [{ ...linear(0, 1 / 100), decimals: 1 }],
      manabon: [linear(5, 1 / 4)],
      energybon: [{ base: 0, growth: (level) => 10 + level / 15 }],
      enfatig: [null, { base: 0, growth: RESOURCE_DRAINS.enfatig }],
      manafatig: [null, { base: 0, growth: RESOURCE_DRAINS.manafatig }],
      endest: [{ base: 0, growth: (level) => 2 + 0.02 * level }],
      manadest: [{ base: 0, growth: (level) => 5 + 0.04 * level }],
    }),
  );
};

const decimalsOf = (value: string) => value.split(".")[1]?.length ?? 0;

const roundTo = (value: number, decimals: number) =>
  Number(value.toFixed(decimals));

export const scaleValue = (
  value: string,
  scale: Scale,
  fromLevel: number,
  toLevel: number,
  extraAmount = 0,
) => {
  const shown = Number(value);
  const from = scale.growth(fromLevel);

  if (!Number.isFinite(shown) || from === 0) return value;

  const decimals = scale.decimals ?? decimalsOf(value);
  const amount = (shown - scale.base) / from;

  const exact =
    minBy(
      [Math.round(amount * 2) / 2, ...(scale.amounts ?? [])].filter(
        (candidate) =>
          roundTo(scale.base + candidate * from, decimals) === shown,
      ),
      (candidate) => Math.abs(candidate - amount),
    ) ?? amount;

  return String(
    roundTo(
      scale.base + (exact + extraAmount) * scale.growth(toLevel),
      decimals,
    ),
  );
};

export type ScalableItem = {
  stat: string;
  lvl: number;
  rarity: string | null;
  type: string | null;
};

const ARMOR_PIECES = new Set(["ARMOR", "HELMET", "GLOVES", "BOOTS", "SHIELD"]);

const ARMOR_FACTOR = new Map(
  Object.entries({
    b: 0.1125,
    w: 0.135,
    p: 0.125,
    m: 0.0625,
    t: 0.0875,
    h: 0.1,
    bw: 0.12375,
    bp: 0.11875,
    bt: 0.1,
    bh: 0.10625,
    pw: 0.13,
    mp: 0.09375,
    pt: 0.115,
    mt: 0.075,
    ht: 0.09375,
    bpw: 0.12,
    bhw: 0.11625,
    bht: 0.1,
    mpt: 0.09375,
    bhpw: 0.12,
    bhmptw: 0.1125,
  }),
);

const ABSORB_FACTOR = new Map(
  Object.entries({
    m: 0.375,
    t: 0.25,
    mp: 0.1875,
    pt: 0.075,
    mt: 0.3125,
    mpt: 0.21,
  }),
);

const DEFENSE_STATS = new Map(
  Object.entries({
    ac: { scale: 8, factors: ARMOR_FACTOR, perBonus: 0.15 },
    absorb: { scale: 8, factors: ABSORB_FACTOR, perBonus: 0.6 },
    absorbm: { scale: 4, factors: ABSORB_FACTOR, perBonus: 0.6 },
  }),
);

const MAX_QUALITY_BONUS = 3;

const MAX_DEFENSE_BONUSES = 6;

export const defenseScale = (
  item: ScalableItem,
  key: string,
  shown: number,
) => {
  const defense = DEFENSE_STATS.get(key);

  if (!defense) return undefined;

  const professions = [...(itemStatValue(item.stat, "reqp") ?? "bhmptw")]
    .sort()
    .join("");

  const factor = ARMOR_PIECES.has(item.type ?? "")
    ? (defense.factors.get(professions) ?? 0)
    : 0;

  const classPower = itemClassPower(item.type);
  const rarity = itemRarityFactor(item.rarity);

  const valueAt = (level: number, quality: number, bonuses: number) =>
    defense.scale *
      factor *
      classPower *
      (rarityPower(level, quality) + levelPower(level)) +
    bonuses * defense.perBonus * levelPower(level) * classPower;

  for (const qualityBonus of range(factor === 0 ? 1 : MAX_QUALITY_BONUS + 1)) {
    for (const halfBonuses of range(MAX_DEFENSE_BONUSES * 2 + 1)) {
      const quality = rarity + qualityBonus;
      const bonuses = halfBonuses / 2;

      if (Math.round(valueAt(item.lvl, quality, bonuses)) === shown) {
        return (level: number, extraBonuses: number) =>
          Math.round(valueAt(level, quality, bonuses + extraBonuses));
      }
    }
  }

  return undefined;
};

const LEGENDARY_BONUS_STATS = new Set([
  "legbon",
  "socket_injection_legbon",
  "socket_fleeting_legbon",
]);

export const scaleStats = (item: ScalableItem, toLevel: number) => {
  const rules = statRules(item.rarity, item.type);

  return parseItemStatEntries(item.stat)
    .filter(({ key }) => key !== "enhancement_upgrade_lvl" && key !== "bonus")
    .map(({ key, value }) => {
      if (value === true) return key;

      const entry = `${key}=${value}`;
      const values = value.split(",");

      if (LEGENDARY_BONUS_STATS.has(key) && values.length === 2) {
        return `${key}=${values[0]},${toLevel}`;
      }

      const defense =
        values.length === 1
          ? defenseScale(item, key, Number(values[0]))
          : undefined;

      if (defense) return `${key}=${defense(toLevel, 0)}`;

      const scales = rules.get(key);

      if (!scales) return entry;

      const scaled = values.map((value, index) => {
        const scale = scales[Math.min(index, scales.length - 1)];

        return scale ? scaleValue(value, scale, item.lvl, toLevel) : value;
      });

      return `${key}=${scaled.join(",")}`;
    });
};

export const itemAtLevel = <Item extends ScalableItem>(
  item: Item,
  level: number,
): Item =>
  level === item.lvl
    ? item
    : {
        ...item,
        lvl: level,
        stat: scaleStats(item, level)
          .map((entry) => (entry.startsWith("lvl=") ? `lvl=${level}` : entry))
          .join(";"),
      };

const fitsWholeAmount = (value: string, scale: Scale, level: number) => {
  const shown = Number(value);
  const growth = scale.growth(level);

  if (!Number.isFinite(shown) || growth === 0) return undefined;

  const amount = Math.round((shown - scale.base) / growth);
  const decimals = scale.decimals ?? decimalsOf(value);

  return roundTo(scale.base + amount * growth, decimals) === shown
    ? amount
    : undefined;
};

const statsFitLevel = (
  item: ScalableItem,
  entries: ReadonlyArray<ItemStatEntry>,
  rules: ReturnType<typeof statRules>,
  level: number,
) => {
  const atLevel = { ...item, lvl: level };
  let scaling = 0;

  for (const { key, value } of entries) {
    if (value === true || LEGENDARY_BONUS_STATS.has(key)) continue;

    const values = value.split(",");

    if (values.length === 1 && DEFENSE_STATS.has(key)) {
      if (!defenseScale(atLevel, key, Number(value))) return false;

      scaling += 1;
      continue;
    }

    const scales = rules.get(key) ?? [];

    for (const [index, part] of values.entries()) {
      const scale = scales[Math.min(index, scales.length - 1)];

      if (!scale) continue;

      const amount = fitsWholeAmount(part, scale, level);

      if (amount === undefined) return false;

      if (amount !== 0) scaling += 1;
    }
  }

  return scaling > 0;
};

const legendaryBonusLevel = (entries: ReadonlyArray<ItemStatEntry>) => {
  const value = entries.find(({ key }) =>
    LEGENDARY_BONUS_STATS.has(key),
  )?.value;

  const level =
    value === undefined || value === true
      ? Number.NaN
      : Number(value.split(",")[1]);

  return Number.isSafeInteger(level) && level > 0 ? level : undefined;
};

export const levelFromStats = (item: ScalableItem, maxLevel: number) => {
  const entries = parseItemStatEntries(item.stat);
  const legendaryLevel = legendaryBonusLevel(entries);

  if (legendaryLevel !== undefined) return legendaryLevel;

  const rules = statRules(item.rarity, item.type);
  const fits = (level: number) => statsFitLevel(item, entries, rules, level);
  const highest = range(maxLevel, 0, -1).find(fits);

  if (highest === undefined || highest === maxLevel) return highest;

  let lowest = highest;

  while (lowest > 1 && fits(lowest - 1)) lowest -= 1;

  return Math.floor((lowest + highest) / 2);
};
