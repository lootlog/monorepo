import {
  itemClassPower,
  itemRarityFactor,
  levelPower,
  rarityPower,
  WEAPON_TYPES,
} from "./item-power.js";
import {
  type BonusContext,
  bonusValue,
  isUpgradeBonusKey,
} from "./item-upgrade.js";
import {
  ABSORB_DESTRUCTION_SHARE,
  ABSORB_FACTOR,
  ARMOR_ATTACK_SPEED_DIVISOR,
  ARMOR_EVADE_DIVISOR,
  ARMOR_FACTOR,
  ARMOR_MANA_DIVISOR,
  ARMOR_MANA_MIN_LEVEL,
  HEALTH_PER_STRENGTH_FACTOR,
  MAGIC_PROFESSIONS,
  MAGIC_RESISTANCE,
  MELEE_TYPES,
  POISON_RESISTANCE,
  WEAPON_DAMAGE,
  WEAPON_SLOW,
} from "./item-creation-factors.js";

export const CREATED_ITEM_TYPES = [
  "ONE_HAND_WEAPON",
  "TWO_HAND_WEAPON",
  "ONE_AND_HALF_HAND_WEAPON",
  "DISTANCE_WEAPON",
  "HELP_WEAPON",
  "WAND_WEAPON",
  "ORB_WEAPON",
  "ARMOR",
  "HELMET",
  "BOOTS",
  "GLOVES",
  "RING",
  "NECKLACE",
  "SHIELD",
  "QUIVER",
] as const;

export type CreatedItemType = (typeof CREATED_ITEM_TYPES)[number];

export const CREATED_ITEM_RARITIES = [
  "COMMON",
  "UNIQUE",
  "UPGRADED",
  "HEROIC",
  "LEGENDARY",
] as const;

type CreatedItemRarity = (typeof CREATED_ITEM_RARITIES)[number];

export const PROFESSION_ORDER = ["w", "p", "b", "m", "t", "h"] as const;

export const DAMAGE_TYPES = [
  "fire",
  "frost",
  "light",
  "poison",
  "wound",
] as const;

export type DamageType = (typeof DAMAGE_TYPES)[number];

export const NATIVE_RESISTANCES = ["resfire", "resfrost", "reslight"] as const;

export type NativeResistance = (typeof NATIVE_RESISTANCES)[number];

export const LEGENDARY_BONUSES = [
  "verycrit",
  "holytouch",
  "curse",
  "glare",
  "lastheal",
  "critred",
  "facade",
  "cleanse",
  "anguish",
  "puncture",
] as const;

export type LegendaryBonus = (typeof LEGENDARY_BONUSES)[number];

export const ITEM_CREATION_ORIGINS = ["standard", "reward", "folded"] as const;

type ItemCreationOrigin = (typeof ITEM_CREATION_ORIGINS)[number];

const BONUS_KEYS = [
  "da",
  "ds",
  "dz",
  "di",
  "hp",
  "heal",
  "adest",
  "crit",
  "critval",
  "critmval",
  "lowcrit",
  "dmgmul",
  "dmgmulphysical",
  "dmgmulfire",
  "dmgmulfrost",
  "dmgmullight",
  "dmgmulpoison",
  "dmgmulwound",
  "dmgmulabsolute",
  "sa",
  "slow",
  "evade",
  "blok",
  "ac",
  "absorb",
  "absorbm",
  "pierceb",
  "armorup",
  "act",
  "resfire",
  "resfrost",
  "reslight",
  "energybon",
  "manabon",
  "enfatig",
  "manafatig",
  "acdmg",
  "resdmg",
  "abdest",
  "lowevade",
  "pierce",
  "attackup",
  "contra",
  "raritymod",
] as const;

export type BonusKey = (typeof BONUS_KEYS)[number];

export const BONUS_RANGES: Record<BonusKey, readonly [number, number]> = {
  da: [0, 6],
  ds: [-2, 6],
  dz: [-2, 6],
  di: [-2, 6],
  hp: [-2, 6],
  heal: [0, 5],
  adest: [0, 5],
  crit: [0, 5],
  critval: [-2, 5],
  critmval: [-2, 5],
  lowcrit: [0, 5],
  dmgmul: [0, 5],
  dmgmulphysical: [0, 5],
  dmgmulfire: [0, 5],
  dmgmulfrost: [0, 5],
  dmgmullight: [0, 5],
  dmgmulpoison: [0, 5],
  dmgmulwound: [0, 5],
  dmgmulabsolute: [0, 5],
  sa: [-2, 5],
  slow: [0, 5],
  evade: [-2, 5],
  blok: [-1, 5],
  ac: [-2, 5],
  absorb: [0, 5],
  absorbm: [0, 5],
  pierceb: [0, 2],
  armorup: [0, 2],
  act: [-2, 5],
  resfire: [-3, 10],
  resfrost: [-3, 10],
  reslight: [-3, 10],
  energybon: [-2, 5],
  manabon: [-2, 5],
  enfatig: [0, 3],
  manafatig: [0, 3],
  acdmg: [0, 5],
  resdmg: [0, 5],
  abdest: [0, 1],
  lowevade: [0, 5],
  pierce: [0, 2],
  attackup: [0, 2],
  contra: [0, 2],
  raritymod: [-1, 1],
};

export const isBonusKey = (value: string): value is BonusKey =>
  BONUS_KEYS.some((key) => key === value);

export type CreatedItem = {
  type: CreatedItemType;
  rarity: CreatedItemRarity;
  level: number;
  professions: string;
  origin: ItemCreationOrigin;
  nativeResistance: NativeResistance | null;
  damageType: DamageType | null;
  legendaryBonus: LegendaryBonus | null;
  bonuses: Readonly<Partial<Record<BonusKey, number>>>;
};

export const canonicalProfessions = (professions: string) =>
  PROFESSION_ORDER.filter((profession) =>
    professions.includes(profession),
  ).join("");

const roundStat = (value: number) =>
  value < 0 ? -Math.round(-value) : Math.round(value);

const byRarity = (
  common: number,
  unique: number,
  upgraded: number,
  heroic: number,
  legendary: number,
): Record<CreatedItemRarity, number> => ({
  COMMON: common,
  UNIQUE: unique,
  UPGRADED: upgraded,
  HEROIC: heroic,
  LEGENDARY: legendary,
});

const WEAPON_BONUSES = byRarity(1, 3, 7, 6, 9);

const SMALL_ARMOR_BONUSES = byRarity(1, 4, 8, 8, 12);

const BONUS_COUNTS: Record<
  CreatedItemType,
  Record<CreatedItemRarity, number>
> = {
  ONE_HAND_WEAPON: WEAPON_BONUSES,
  TWO_HAND_WEAPON: WEAPON_BONUSES,
  ONE_AND_HALF_HAND_WEAPON: WEAPON_BONUSES,
  DISTANCE_WEAPON: WEAPON_BONUSES,
  HELP_WEAPON: WEAPON_BONUSES,
  WAND_WEAPON: WEAPON_BONUSES,
  ORB_WEAPON: WEAPON_BONUSES,
  ARMOR: WEAPON_BONUSES,
  SHIELD: WEAPON_BONUSES,
  QUIVER: WEAPON_BONUSES,
  HELMET: SMALL_ARMOR_BONUSES,
  GLOVES: SMALL_ARMOR_BONUSES,
  BOOTS: SMALL_ARMOR_BONUSES,
  RING: byRarity(5, 9, 13, 13, 17),
  NECKLACE: byRarity(6, 10, 14, 14, 18),
};

const FOLDED_ARMOR_MAX_LEVEL_BONUSES = 5;

const FOLDED_ARMOR_BONUSES = 3;

const FOLDED_ARMOR_MAX_LEVEL = 300;

export const canBeFolded = (type: CreatedItemType) => type === "ARMOR";

const originBonuses = ({ origin, type, level }: CreatedItem) => {
  if (origin === "folded" && canBeFolded(type)) {
    return level >= FOLDED_ARMOR_MAX_LEVEL
      ? FOLDED_ARMOR_MAX_LEVEL_BONUSES
      : FOLDED_ARMOR_BONUSES;
  }

  return origin === "reward" ? 1 : 0;
};

export const bonusBudget = (item: CreatedItem) =>
  BONUS_COUNTS[item.type][item.rarity] + originBonuses(item);

const bonusCost = (key: BonusKey) => (key === "adest" ? -1 : 1);

const bonusEntries = (item: CreatedItem) =>
  BONUS_KEYS.flatMap((key) => {
    const amount = item.bonuses[key] ?? 0;

    return amount === 0 ? [] : [[key, amount] as const];
  });

export const spentBonuses = (item: CreatedItem) =>
  bonusEntries(item).reduce(
    (sum, [key, amount]) => sum + bonusCost(key) * amount,
    0,
  );

const isBonusInRange = (key: BonusKey, amount: number) => {
  const [min, max] = BONUS_RANGES[key];

  return Number.isInteger(amount) && amount >= min && amount <= max;
};

export const standardBonusAmount = (
  item: CreatedItem,
  key: BonusKey,
  wanted: number,
) => {
  const current = item.bonuses[key] ?? 0;
  const [min, max] = BONUS_RANGES[key];
  const step = Math.sign(wanted - current);
  const spentBefore = spentBonuses(item);

  const fits = (amount: number) => {
    const spent = spentBonuses({
      ...item,
      bonuses: { ...item.bonuses, [key]: amount },
    });

    return spent <= bonusBudget(item) || spent <= spentBefore;
  };

  let amount = current;

  while (
    amount !== wanted &&
    isBonusInRange(key, amount + step) &&
    fits(amount + step)
  ) {
    amount += step;
  }

  return Math.min(max, Math.max(min, amount));
};

export type ItemCreationIssues = {
  unspentBonuses: number;
  outOfRange: ReadonlyArray<BonusKey>;
  unusedDamageType: boolean;
};

const DEFENCE_TYPES: ReadonlySet<CreatedItemType> = new Set([
  "ARMOR",
  "SHIELD",
  "HELMET",
  "GLOVES",
  "BOOTS",
]);

export const hasNativeDefence = (type: CreatedItemType) =>
  DEFENCE_TYPES.has(type);

export const damageTypesOf = (type: CreatedItemType) =>
  DAMAGE_TYPES.filter((damageType) => {
    const factors = WEAPON_DAMAGE[type]?.[damageType];

    return factors !== undefined && (factors[1] ?? 0) > 0;
  });

export const findItemCreationIssues = (
  item: CreatedItem,
): ItemCreationIssues => ({
  unspentBonuses: bonusBudget(item) - spentBonuses(item),
  outOfRange: bonusEntries(item)
    .filter(([key, amount]) => !isBonusInRange(key, amount))
    .map(([key]) => key),
  unusedDamageType:
    item.damageType !== null &&
    !damageTypesOf(item.type).includes(item.damageType),
});

const ALL_PROFESSIONS = PROFESSION_ORDER.join("");

export const nativeResistanceOf = (item: CreatedItem): NativeResistance =>
  item.nativeResistance ??
  NATIVE_RESISTANCES[item.level % NATIVE_RESISTANCES.length] ??
  "resfire";

type StatValue =
  | { readonly kind: "number"; readonly value: number }
  | { readonly kind: "text"; readonly value: string };

const amountOf = (value: number): StatValue => ({ kind: "number", value });

const textOf = (value: string): StatValue => ({ kind: "text", value });

const rarityTier = (item: CreatedItem, boost: number) =>
  itemRarityFactor(item.rarity) + (item.bonuses.raritymod ?? 0) + boost;

const itemPower = (item: CreatedItem, boost: number) =>
  rarityPower(item.level, rarityTier(item, boost)) + levelPower(item.level);

const numberOf = (value: StatValue | undefined) =>
  value?.kind === "number" ? value.value : 0;

type NativeStats = {
  readonly item: CreatedItem;
  readonly professions: string;
  readonly stats: Map<string, StatValue>;
  readonly set: (key: string, value: number) => void;
};

const SHIELD_BLOCK_FACTOR = new Map(Object.entries({ p: 1.2, wp: 1.1 }));

const addDefenceStats = ({ item, professions, set }: NativeStats) => {
  const classPower = itemClassPower(item.type);
  const power = itemPower(item, 0);
  const absorbFactor = ABSORB_FACTOR.get(professions) ?? 0;
  const resistance = MAGIC_RESISTANCE.get(professions) ?? 0;
  const resistanceGrowth = MAGIC_PROFESSIONS.has(professions) ? 2 : 1;

  set(
    "ac",
    8 *
      (ARMOR_FACTOR.get(professions) ?? 0.125) *
      classPower *
      itemPower(item, item.bonuses.armorup ?? 0),
  );
  set("absorb", 8 * absorbFactor * classPower * power);
  set("absorbm", 4 * absorbFactor * classPower * power);
  set(
    nativeResistanceOf(item),
    resistance === 0 ? 0 : resistance + rarityTier(item, 0) * resistanceGrowth,
  );
  set("act", POISON_RESISTANCE.get(professions) ?? 0);
};

const healthPerStrength = (factor: number, level: number) =>
  Number((Math.max(10, 10 * roundStat(0.1 * factor * level)) / 100).toFixed(1));

const addArmorStats = ({ item, professions, stats, set }: NativeStats) => {
  const { level } = item;
  const manaDivisor = ARMOR_MANA_DIVISOR.get(professions);
  const attackSpeedDivisor = ARMOR_ATTACK_SPEED_DIVISOR.get(professions);
  const evadeDivisor = ARMOR_EVADE_DIVISOR.get(professions);
  const healthFactor = HEALTH_PER_STRENGTH_FACTOR.get(professions) ?? 0;

  if (professions === "" || professions === ALL_PROFESSIONS) {
    set(
      "ac",
      numberOf(stats.get("ac")) -
        Math.floor(Math.max(1, 0.25 * levelPower(level))),
    );
  }

  if (level >= ARMOR_MANA_MIN_LEVEL && manaDivisor) {
    set("manabon", level / manaDivisor);
  }

  if (healthFactor > 0) set("hpbon", healthPerStrength(healthFactor, level));

  if (evadeDivisor) set("evade", level / evadeDivisor);

  if (attackSpeedDivisor) set("sa", (100 * level) / attackSpeedDivisor);
};

const addWeaponStats = ({ item, professions, stats, set }: NativeStats) => {
  const { level, type } = item;
  const isQuiver = type === "QUIVER";
  const physical = WEAPON_DAMAGE[type]?.[item.damageType ?? "normal"]?.[0] ?? 0;

  if (isQuiver && professions.includes("h")) {
    set("acdmg", roundStat(8e-4 * (level * level + 130 * level + 620)));
  }

  if (
    (MELEE_TYPES.has(type) && professions === "p") ||
    (isQuiver && professions === "t")
  ) {
    set("resdmg", 1);
  }

  if (physical === 0) return;

  const damage = 8 * physical * itemPower(item, item.bonuses.attackup ?? 0);

  if (!isQuiver) {
    stats.set(
      "dmg",
      textOf(`${roundStat(0.9 * damage)},${roundStat(1.1 * damage)}`),
    );
  } else if (professions.includes("h")) {
    set("pdmg", roundStat(damage));
  }
};

const nativeStats = (item: CreatedItem): Map<string, StatValue> => {
  const stats = new Map<string, StatValue>();

  const native: NativeStats = {
    item,
    professions: canonicalProfessions(item.professions),
    stats,
    set: (key, value) => {
      if (value !== 0) stats.set(key, amountOf(value));
    },
  };

  if (hasNativeDefence(item.type)) addDefenceStats(native);

  if (item.type === "ARMOR") addArmorStats(native);

  if (item.type === "SHIELD") {
    native.set(
      "blok",
      (SHIELD_BLOCK_FACTOR.get(native.professions) ?? 1) * item.level,
    );
  }

  addWeaponStats(native);

  return stats;
};

const damageTypeStat = (item: CreatedItem, damageType: DamageType) => {
  const factor = WEAPON_DAMAGE[item.type]?.[damageType]?.[1] ?? 0;
  const damage = 8 * factor * itemPower(item, item.bonuses.attackup ?? 0);
  const rounded = roundStat(damage);

  if (rounded === 0) return null;

  const slow = (kind: "frost" | "poison") =>
    roundStat(100 * (WEAPON_SLOW[item.type]?.[kind] ?? 0) * item.level);

  switch (damageType) {
    case "fire":
      return String(rounded);
    case "frost":
      return `${slow("frost")},${rounded}`;
    case "poison":
      return `${slow("poison")},${rounded}`;
    case "light":
      return `${roundStat(0.8 * damage)},${roundStat(1.2 * damage)}`;
    case "wound":
      return `25,${rounded}`;
  }
};

const MANUAL_BONUS_VALUES = {
  contra: [50, 60],
  pierce: [20, 25],
  pierceb: [50, 60],
} as const;

const LINEAR_BONUSES = {
  dmgmul: 3,
  dmgmulphysical: 3,
  dmgmulpoison: 5,
  dmgmulwound: 5,
  dmgmulfire: 4,
  dmgmulfrost: 4,
  dmgmullight: 4,
  dmgmulabsolute: 5,
} as const;

const isLinearBonus = (key: BonusKey): key is keyof typeof LINEAR_BONUSES =>
  key in LINEAR_BONUSES;

const isManualBonus = (
  key: BonusKey,
): key is keyof typeof MANUAL_BONUS_VALUES => key in MANUAL_BONUS_VALUES;

const bonusStat = (
  item: CreatedItem,
  key: BonusKey,
  amount: number,
): StatValue | null => {
  const { level } = item;

  const context: BonusContext = {
    level,
    levelPower: levelPower(level),
    rarityPower: rarityPower(level, rarityTier(item, 0)),
    classPower: itemClassPower(item.type),
    type: item.type,
  };

  if (isLinearBonus(key)) return amountOf(amount * LINEAR_BONUSES[key]);

  if (isManualBonus(key))
    return amountOf(MANUAL_BONUS_VALUES[key][amount >= 2 ? 1 : 0]);

  switch (key) {
    case "attackup":
    case "armorup":
    case "raritymod":
      return null;
    case "sa":
    case "slow":
      return amountOf(roundStat(bonusValue(key, amount, context)));
    case "abdest":
      return amountOf(
        (professionsAreBladeDancer(item) && item.type === "ONE_HAND_WEAPON"
          ? 0.33
          : (ABSORB_DESTRUCTION_SHARE.get(item.type) ?? 0.3)) *
          (context.rarityPower + context.levelPower),
      );
    case "acdmg":
      return amountOf(
        1 +
          (amount *
            ((isWeaponType(item.type) ? 1 : 0.75) * context.levelPower)) /
            50,
      );
    case "adest":
      return amountOf(
        4 +
          amount *
            (0.5 * level + 0.1 * context.levelPower * context.classPower),
      );
    case "enfatig":
      return textOf(
        `${Math.min(100, 40 * amount)},${roundStat(2 + 0.04 * level)}`,
      );
    case "manafatig":
      return textOf(
        `${Math.min(100, 40 * amount)},${roundStat(6 + 0.08 * level)}`,
      );
    case "energybon":
      return amountOf(amount * (10 + level / 15));
    default:
      return isUpgradeBonusKey(key)
        ? amountOf(bonusValue(key, amount, context))
        : null;
  }
};

const isWeaponType = (type: CreatedItemType) =>
  WEAPON_TYPES.has(type) || type === "QUIVER";

const professionsAreBladeDancer = (item: CreatedItem) =>
  canonicalProfessions(item.professions) === "b";

const UNROUNDED_STATS: ReadonlySet<string> = new Set(["hpbon"]);

export const CREATED_ITEM_RARITY_STAT: Record<CreatedItemRarity, string> = {
  COMMON: "common",
  UNIQUE: "unique",
  UPGRADED: "upgraded",
  HEROIC: "heroic",
  LEGENDARY: "legendary",
};

export const createdItemStats = (item: CreatedItem) => {
  const stats = nativeStats(item);

  for (const [key, amount] of bonusEntries(item)) {
    const value = bonusStat(item, key, amount);
    const current = stats.get(key);

    if (value === null) continue;

    stats.set(
      key,
      value.kind === "number" && current?.kind === "number"
        ? amountOf(current.value + value.value)
        : value,
    );
  }

  if (item.damageType) {
    const value = damageTypeStat(item, item.damageType);

    if (value !== null) stats.set(item.damageType, textOf(value));
  }

  if (item.legendaryBonus) {
    stats.set("legbon", textOf(`${item.legendaryBonus},${item.level}`));
  }

  const entries = [...stats].flatMap(([key, value]) => {
    const shown =
      value.kind === "text" || UNROUNDED_STATS.has(key)
        ? String(value.value)
        : String(roundStat(value.value));

    return shown === "0" ? [] : [`${key}=${shown}`];
  });

  const professions = canonicalProfessions(item.professions);

  return [
    ...entries,
    `rarity=${CREATED_ITEM_RARITY_STAT[item.rarity]}`,
    ...(professions === "" ? [] : [`reqp=${professions}`]),
    `lvl=${item.level}`,
  ].join(";");
};

const VALUE_RARITY: Record<CreatedItemRarity, number> = {
  COMMON: 0,
  UNIQUE: 1,
  UPGRADED: 3,
  HEROIC: 3,
  LEGENDARY: 7,
};

export const createdItemValue = (item: CreatedItem) => {
  const levelFactor = -4000 + 200_000 / (1 + 45 * Math.exp(-item.level / 45));
  const typeFactor = isWeaponType(item.type) ? 1.5 : 1;

  return roundStat(levelFactor * typeFactor * (1 + VALUE_RARITY[item.rarity]));
};
