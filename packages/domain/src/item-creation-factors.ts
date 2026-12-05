import type { CreatedItemType, DamageType } from "./item-creation.js";

const STRENGTH_FACTOR = 0.31875;

type DamageFactors = Partial<
  Record<DamageType | "normal", readonly [number, number?]>
>;

const QUIVER_DAMAGE: DamageFactors = {
  normal: [0.03028125],
  poison: [0, (STRENGTH_FACTOR / 10) * 0.85],
  fire: [0, STRENGTH_FACTOR * 0.15],
  frost: [0, STRENGTH_FACTOR * 0.135],
  light: [0, STRENGTH_FACTOR * 0.15],
};

export const WEAPON_DAMAGE: Partial<Record<CreatedItemType, DamageFactors>> = {
  ONE_HAND_WEAPON: {
    normal: [STRENGTH_FACTOR * 1.06],
    wound: [STRENGTH_FACTOR * 0.83, (STRENGTH_FACTOR / 10) * 2.75],
    poison: [STRENGTH_FACTOR * 0.83, (STRENGTH_FACTOR / 10) * 2.5],
    fire: [STRENGTH_FACTOR * 0.9, STRENGTH_FACTOR * 0.5],
    frost: [STRENGTH_FACTOR * 0.9, STRENGTH_FACTOR * 0.45],
    light: [STRENGTH_FACTOR * 0.9, STRENGTH_FACTOR * 0.5],
  },
  TWO_HAND_WEAPON: {
    normal: [STRENGTH_FACTOR * 1.75],
    wound: [0.4606, 0.153],
    poison: [0.4606, (STRENGTH_FACTOR / 10) * 2.5],
    fire: [STRENGTH_FACTOR * 1.53, STRENGTH_FACTOR * 0.75],
    frost: [STRENGTH_FACTOR * 1.53, STRENGTH_FACTOR * 0.675],
    light: [STRENGTH_FACTOR * 1.53, STRENGTH_FACTOR * 0.75],
  },
  ONE_AND_HALF_HAND_WEAPON: {
    normal: [STRENGTH_FACTOR * 1.25],
    wound: [STRENGTH_FACTOR * 1.025, 0.1084],
    poison: [STRENGTH_FACTOR * 1.025, (STRENGTH_FACTOR / 10) * 2.5],
    fire: [0.4016, STRENGTH_FACTOR * 0.65],
    frost: [0.4016, 0.1865],
    light: [0.4016, STRENGTH_FACTOR * 0.65],
  },
  DISTANCE_WEAPON: {
    normal: [STRENGTH_FACTOR * 1.35],
    wound: [STRENGTH_FACTOR * 0.91, (STRENGTH_FACTOR / 10) * 3.25],
    poison: [STRENGTH_FACTOR * 0.91, (STRENGTH_FACTOR / 10) * 3.5],
    fire: [STRENGTH_FACTOR * 0.7, STRENGTH_FACTOR * 0.71],
    frost: [STRENGTH_FACTOR * 0.7, STRENGTH_FACTOR * 0.64],
    light: [STRENGTH_FACTOR * 0.7, 0.2258],
  },
  HELP_WEAPON: {
    normal: [STRENGTH_FACTOR * 0.755],
    wound: [STRENGTH_FACTOR * 0.595, (STRENGTH_FACTOR / 10) * 1.15],
    poison: [STRENGTH_FACTOR * 0.595, (STRENGTH_FACTOR / 10) * 1.05],
  },
  WAND_WEAPON: {
    fire: [0, STRENGTH_FACTOR],
    frost: [0, STRENGTH_FACTOR * 0.85],
    light: [0, 0.3653],
  },
  ORB_WEAPON: {
    fire: [0, STRENGTH_FACTOR * 0.475],
    frost: [0, STRENGTH_FACTOR * 0.425],
    light: [0, 0.1528],
  },
  QUIVER: QUIVER_DAMAGE,
};

export const WEAPON_SLOW: Partial<
  Record<CreatedItemType, Partial<Record<"frost" | "poison", number>>>
> = {
  ONE_HAND_WEAPON: { frost: 0.009566, poison: 0.008925 },
  TWO_HAND_WEAPON: { frost: 0.01, poison: 0.008925 },
  ONE_AND_HALF_HAND_WEAPON: { frost: 0.01, poison: 0.008925 },
  DISTANCE_WEAPON: { frost: 0.0073529, poison: 0.0044625 },
  HELP_WEAPON: { poison: 0.006375 },
  WAND_WEAPON: { frost: 0.01 },
  ORB_WEAPON: { frost: 0.0073529 },
  QUIVER: { frost: 0.0073529, poison: 0.0044625 },
};

export const ARMOR_FACTOR = new Map(
  Object.entries({
    w: 0.135,
    p: 0.125,
    b: 0.1125,
    m: 0.0625,
    t: 0.0875,
    h: 0.1,
    wb: 0.12375,
    pb: 0.11875,
    bt: 0.1,
    bh: 0.10625,
    wp: 0.13,
    pm: 0.09375,
    pt: 0.115,
    mt: 0.075,
    th: 0.09375,
    wpb: 0.12,
    wbh: 0.11625,
    bth: 0.1,
    pmt: 0.09375,
    wpbh: 0.12,
    wpbmth: 0.1125,
    "": 0.1125,
  }),
);

export const ABSORB_FACTOR = new Map(
  Object.entries({
    m: 0.375,
    t: 0.25,
    pm: 0.1875,
    pt: 0.075,
    mt: 0.3125,
    pmt: 0.21,
  }),
);

export const MAGIC_RESISTANCE = new Map(
  Object.entries({
    b: 2,
    p: 6,
    m: 10,
    t: 8,
    h: 4,
    wb: 1,
    pb: 4,
    bt: 5,
    bh: 3,
    wp: 3,
    pm: 8,
    pt: 7,
    mt: 9,
    th: 6,
    wpb: 2,
    wbh: 2,
    bth: 5,
    pmt: 8,
    wpbh: 3,
  }),
);

export const MAGIC_PROFESSIONS: ReadonlySet<string> = new Set([
  "m",
  "t",
  "pm",
  "mt",
  "pmt",
]);

export const POISON_RESISTANCE = new Map(
  Object.entries({
    b: 8,
    w: 1,
    t: 12,
    h: 16,
    wb: 5,
    pb: 4,
    bt: 10,
    bh: 12,
    wp: 1,
    pt: 6,
    mt: 6,
    th: 14,
    wpb: 3,
    wbh: 8,
    bth: 12,
    pmt: 4,
    wpbh: 6,
  }),
);

export const ARMOR_MANA_DIVISOR = new Map(
  Object.entries({ m: 3, t: 6, mt: 6, pmt: 6 }),
);

export const ARMOR_ATTACK_SPEED_DIVISOR = new Map(
  Object.entries({ t: 400, h: 200, bt: 550, bh: 400, th: 300, bth: 400 }),
);

export const ARMOR_EVADE_DIVISOR = new Map(
  Object.entries({ b: 3, bt: 6, bh: 6, bth: 7 }),
);

export const HEALTH_PER_STRENGTH_FACTOR = new Map(
  Object.entries({ w: 1, p: 1, wp: 1, wb: 0.5, pb: 0.5, wpb: 50 / 83 }),
);

export const ABSORB_DESTRUCTION_SHARE = new Map(
  Object.entries({
    ONE_AND_HALF_HAND_WEAPON: 0.33,
    TWO_HAND_WEAPON: 0.36,
    HELP_WEAPON: 0.24,
    ORB_WEAPON: 0.21,
    QUIVER: 0.12,
  }),
);

export const MELEE_TYPES: ReadonlySet<CreatedItemType> = new Set([
  "ONE_HAND_WEAPON",
  "ONE_AND_HALF_HAND_WEAPON",
  "TWO_HAND_WEAPON",
]);

export const ARMOR_MANA_MIN_LEVEL = 21;
