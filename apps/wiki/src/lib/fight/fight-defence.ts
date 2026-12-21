import { MAX_RESISTANCE } from "@/lib/character-stats";
import { chance } from "./fight-hit-effects";
import type { RollKind, Rolls } from "./fight-random";
import { buffTotal } from "./fight-skills";
import {
  type Element,
  isBelow,
  type FighterState,
  type Profession,
  type ResourceDrain,
} from "./fight-state";
import { clamp } from "es-toolkit";

export type Drained = { readonly amount: number; readonly reduced: number };

export const LEVEL_CAP_FOR_CHANCES = 300;

export const MAX_EVADE_OR_BLOCK = 50;

const EVADE_OR_BLOCK_PER_POINT = 20;

const ARMOR_FLOOR = 0.5;

const ARMOR_FORMULA_VERTEX = 1.13 / 0.62;

const UNAVOIDABLE: ReadonlySet<Profession> = new Set(["m"]);

export const NO_DRAIN: Drained = { amount: 0, reduced: 0 };

export const PHYSICAL_ABSORB_SHARE = 0.75;

export const puncture = (attacker: FighterState) =>
  attacker.combatant.legendary.puncture / 100;

export const armorReduced = (damage: number, armor: number) => {
  if (damage <= 0 || armor <= 0) return Math.max(0, damage);

  const effectiveArmor = Math.min(armor, ARMOR_FORMULA_VERTEX * damage);

  return Math.max(
    0,
    damage - effectiveArmor * (1.13 - (0.31 * effectiveArmor) / damage),
  );
};

const cappedChance = (percent: number) =>
  clamp(percent, 0, MAX_EVADE_OR_BLOCK) / 100;

const percentPerPoint = (attacker: FighterState) =>
  EVADE_OR_BLOCK_PER_POINT /
  Math.min(attacker.combatant.level, LEVEL_CAP_FOR_CHANCES);

const puncturedChance = (
  points: number,
  percent: number,
  attacker: FighterState,
) => (points * percentPerPoint(attacker) + percent) * (1 - puncture(attacker));

export const evadeParts = (defender: FighterState, attacker: FighterState) => {
  if (UNAVOIDABLE.has(attacker.combatant.profession) || defender.stunned)
    return null;

  const perPoint = percentPerPoint(attacker);

  const { adrenalinEvade } = defender.combatant.passives;

  const adrenaline = isBelow(defender, adrenalinEvade)
    ? adrenalinEvade.value
    : 0;

  const own = puncturedChance(
    defender.combatant.evadePoints,
    defender.combatant.evadePercent,
    attacker,
  );

  const lowered =
    attacker.combatant.evadeReduction * perPoint +
    attacker.combatant.evadeReductionPercent;

  return {
    own,
    lowered,
    puncture: puncture(attacker) * 100,
    points: Math.max(0, own - lowered),
    adrenaline: Math.max(0, adrenaline + Math.min(0, own - lowered)),
  };
};

export const evadeChance = (
  defender: FighterState,
  attacker: FighterState,
  activeReduction: number,
) => {
  const parts = evadeParts(defender, attacker);

  return parts
    ? cappedChance(parts.points + parts.adrenaline - activeReduction)
    : 0;
};

export const blockParts = (
  defender: FighterState,
  attacker: FighterState,
  activeReduction: number,
) =>
  !defender.combatant.hasShield || defender.stunned
    ? null
    : {
        own: puncturedChance(
          defender.combatant.blockPoints,
          defender.combatant.blockPercent,
          attacker,
        ),
        skills: buffTotal(defender, "active_block_per"),
        activeReduction,
        passiveReduction: attacker.combatant.passives.blockReduction,
        auraReduction: buffTotal(defender, "active_decblock_per-enemies"),
      };

export type BlockParts = NonNullable<ReturnType<typeof blockParts>>;

export const blockChance = (
  defender: FighterState,
  attacker: FighterState,
  activeReduction: number,
) => {
  const parts = blockParts(defender, attacker, activeReduction);

  return parts
    ? cappedChance(
        parts.own +
          parts.skills -
          parts.activeReduction -
          parts.passiveReduction -
          parts.auraReduction,
      )
    : 0;
};

export const armorBuff = (defender: FighterState) =>
  buffTotal(defender, "achpp_per", "ac_per", "aura-ac_per", "sunshield_per");

export const shieldBuff = (defender: FighterState) =>
  buffTotal(defender, "acshield_per");

const bonusArmor = (defender: FighterState) =>
  (defender.combatant.armor * armorBuff(defender)) / 100 +
  (defender.combatant.shieldArmor * shieldBuff(defender)) / 100;

export const isArmorBroken = (defender: FighterState) =>
  defender.combatant.armor - defender.armorLost <=
  ARMOR_FLOOR * defender.combatant.armor;

export const currentArmor = (defender: FighterState) =>
  Math.max(
    ARMOR_FLOOR * defender.combatant.armor,
    defender.combatant.armor - defender.armorLost,
  ) + bonusArmor(defender);

export const armorAgainst = (defender: FighterState, attacker: FighterState) =>
  currentArmor(defender) * (1 - puncture(attacker));

export const destroyArmor = (defender: FighterState, amount: number) => {
  defender.armorLost +=
    amount * (1 - defender.combatant.armorDestructionReduction / 100);

  return amount;
};

const ELEMENT_RESISTANCES: Record<
  Element,
  {
    readonly stat: "resistFire" | "resistFrost" | "resistLight";
    readonly buff: string;
  }
> = {
  fire: { stat: "resistFire", buff: "resfire_per" },
  frost: { stat: "resistFrost", buff: "resfrost_per" },
  light: { stat: "resistLight", buff: "reslight_per" },
};

const ELEMENTS: readonly Element[] = ["fire", "frost", "light"];

const heldResistance = (defender: FighterState, element: Element) => {
  const { stat, buff } = ELEMENT_RESISTANCES[element];

  return (
    defender.combatant[stat] +
    buffTotal(defender, buff) +
    buffTotal(defender, "aura-resall") -
    defender.resistanceLost[element]
  );
};

export const elementResistance = (defender: FighterState, element: Element) =>
  Math.max(0, heldResistance(defender, element)) / 100;

export const resistanceReduction = (resistance: number) =>
  Math.min(MAX_RESISTANCE / 100, resistance);

export const destroyResistance = (
  attacker: FighterState,
  defender: FighterState,
) => {
  const amount = attacker.combatant.resistanceDestruction;

  const ownLeft = (element: Element) =>
    defender.combatant[ELEMENT_RESISTANCES[element].stat] -
    defender.resistanceLost[element];

  if (amount <= 0 || ELEMENTS.every((element) => ownLeft(element) <= 0)) {
    return 0;
  }

  for (const element of ELEMENTS) {
    defender.resistanceLost[element] += clamp(ownLeft(element), 0, amount);
  }

  return amount;
};

export const destroyAbsorb = (
  attacker: FighterState,
  defender: FighterState,
) => {
  const amount =
    attacker.combatant.absorbDestruction *
    (1 - defender.combatant.absorbDestructionReduction / 100);

  if (amount <= 0) return 0;

  const destroyed = Math.min(
    amount,
    Math.max(defender.absorbLeft, defender.absorbMagicLeft),
  );

  defender.absorbLeft = Math.max(0, defender.absorbLeft - amount);
  defender.absorbMagicLeft = Math.max(0, defender.absorbMagicLeft - amount);

  return Math.round(destroyed);
};

export const NO_ABSORB_SHARE_DESTROYED = { absorb: 0, absorbMagic: 0 };

export const destroyAbsorbShare = (defender: FighterState, percent: number) => {
  const share =
    (percent / 100) * (1 - defender.combatant.absorbDestructionReduction / 100);

  if (share <= 0) return NO_ABSORB_SHARE_DESTROYED;

  const destroyed = {
    absorb: Math.round(defender.absorbLeft * share),
    absorbMagic: Math.round(defender.absorbMagicLeft * share),
  };

  defender.absorbLeft *= 1 - share;
  defender.absorbMagicLeft *= 1 - share;

  return destroyed;
};

export const renewAbsorb = (attacker: FighterState) => {
  const share = attacker.combatant.absorbRenewal / 100;
  const { absorb, absorbMagic } = attacker.combatant;

  if (share <= 0) return { absorb: 0, absorbMagic: 0 };

  const absorbRenewed = Math.min(absorb - attacker.absorbLeft, share * absorb);

  const absorbMagicRenewed = Math.min(
    absorbMagic - attacker.absorbMagicLeft,
    share * absorbMagic,
  );

  attacker.absorbLeft += absorbRenewed;
  attacker.absorbMagicLeft += absorbMagicRenewed;

  return {
    absorb: Math.round(absorbRenewed),
    absorbMagic: Math.round(absorbMagicRenewed),
  };
};

export const destroyResource = (
  holder: FighterState,
  pool: "energy" | "mana",
  amount: number,
): Drained => {
  if (amount <= 0) return NO_DRAIN;

  const { adrenalinDrainReduction } = holder.combatant.passives;

  const reduction =
    holder.combatant.drainReduction +
    (isBelow(holder, adrenalinDrainReduction)
      ? adrenalinDrainReduction.value
      : 0);

  const resisted = Math.min(amount, holder.combatant.drainResist[pool]);

  const reduced =
    resisted +
    Math.round(((amount - resisted) * Math.min(100, reduction)) / 100);

  const destroyed = Math.min(holder[pool], amount - reduced);

  holder[pool] -= destroyed;

  return { amount: Math.round(destroyed), reduced };
};

export const drain = (
  attacker: FighterState,
  pool: "energy" | "mana",
  { chance: percent, amount }: ResourceDrain,
  rolls: Rolls,
  kind: RollKind,
): Drained =>
  chance(rolls, kind, percent)
    ? destroyResource(attacker, pool, amount)
    : NO_DRAIN;

export const absorbFrom = (
  damage: number,
  share: number,
  pool: number,
  ignored: number,
) => {
  const absorbed = Math.min(pool * (1 - ignored), damage * share);

  return { damage: damage - absorbed, absorbed };
};
