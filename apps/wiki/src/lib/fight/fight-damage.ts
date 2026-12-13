import { critValueShift } from "./fight-crit";
import {
  absorbFrom,
  armorAgainst,
  armorReduced,
  destroyArmor,
  elementResistance,
  PHYSICAL_ABSORB_SHARE,
  puncture,
  resistanceReduction,
} from "./fight-defence";
import { isDistance } from "./fight-passives";
import type { Rolls } from "./fight-random";
import { buffTotal, type ActionPlan } from "./fight-skills";
import {
  MELEE,
  roll,
  type DamageRange,
  type Element,
  type ElementalBonus,
  type FighterState,
} from "./fight-state";

export type ElementalDamage = {
  readonly fire: number;
  readonly frost: number;
  readonly light: number;
};

export const MAGIC_ARMOR_FACTOR = 0.5;

export const MAGIC_ABSORB_SHARE = 0.9;

const LIGHT_RAMP_PER_ATTACK = 0.025;

const LIGHT_RAMP_MAX = 0.5;

const UNCOUNTED_LIGHT_ATTACKS = 1;

export type Hit = {
  attacker: FighterState;
  defender: FighterState;
  plan: ActionPlan;
  crit: number;
  scale: number;
  vulture: number;
  rage: number;
  rolls: Rolls;
};

export const critValueBonus = (
  attacker: FighterState,
  defender: FighterState,
) =>
  buffTotal(attacker, "critval-allies", "critval-enemies") +
  critValueShift(attacker, defender);

export const MIN_CRIT_VALUE = 100;

export const physicalCritValue = (
  attacker: FighterState,
  defender: FighterState,
) =>
  Math.max(
    MIN_CRIT_VALUE,
    attacker.combatant.critValue + critValueBonus(attacker, defender),
  );

const critValue = ({ attacker, defender }: Hit) =>
  physicalCritValue(attacker, defender);

export const magicCritValue = (
  attacker: FighterState,
  defender: FighterState,
  element: number,
) =>
  Math.max(
    MIN_CRIT_VALUE,
    attacker.combatant.critMagicValue +
      element +
      buffTotal(attacker, "critmval-allies", "critmval-enemies") +
      critValueShift(attacker, defender),
  );

export const physicalAuraBonus = (attacker: FighterState) =>
  buffTotal(attacker, "aura-adddmg2_per-meele_physical");

export const physicalStrength = (hit: Hit) => {
  const { attacker, plan, crit, scale, vulture, rage, rolls } = hit;
  const added = plan.effect("adddmg_physical-perw") / 100 + rage;
  const rolled = roll(rolls, "physical", attacker.combatant.physical);

  return {
    rolled,
    strength:
      rolled *
      (crit > 0 ? (crit * critValue(hit)) / 100 + added : 1 + added) *
      (1 + physicalAuraBonus(attacker) / 100) *
      scale *
      (1 + vulture),
  };
};

const critMagicValue = ({ attacker, defender }: Hit, element: number) =>
  magicCritValue(attacker, defender, element);

export const lightRamp = (attacker: FighterState, defender: FighterState) =>
  Math.min(
    LIGHT_RAMP_MAX,
    LIGHT_RAMP_PER_ATTACK *
      Math.max(
        0,
        (attacker.lightAttacks.get(defender.index) ?? 0) -
          UNCOUNTED_LIGHT_ATTACKS,
      ),
  );

export const magicStrength = (hit: Hit) => {
  const { attacker, defender, plan, crit, scale, rolls } = hit;
  const a = attacker.combatant;

  const ramp = lightRamp(attacker, defender);

  const multiplier = (element: keyof ElementalBonus, added: number) =>
    crit > 0
      ? (crit * critMagicValue(hit, a.critMagicBonus[element])) / 100 + added
      : 1 + added;

  const rolled = (element: Element, range: DamageRange, factor: number) =>
    range.max <= 0 ? 0 : roll(rolls, element, range) * factor * scale;

  return {
    fire: rolled(
      "fire",
      a.fire,
      multiplier("fire", plan.effect("adddmg_fire-perw") / 100),
    ),
    frost: rolled("frost", a.frost, multiplier("frost", 0)),
    light: rolled("light", a.light, (1 + ramp) * multiplier("light", 0)),
  };
};

export const physicalAbsorbShare = (
  attacker: FighterState,
  defender: FighterState,
) => {
  const { profession } = attacker.combatant;

  if (MELEE.has(profession)) return PHYSICAL_ABSORB_SHARE;

  return isDistance(attacker)
    ? Math.min(PHYSICAL_ABSORB_SHARE, defender.combatant.absorbDistance / 100)
    : 0;
};

export const physicalDamage = (
  hit: Hit,
  pierced: boolean,
  blockFactor: number,
) => {
  const { attacker, defender, plan } = hit;
  const { rolled, strength } = physicalStrength(hit);

  const { physical } = attacker.combatant;

  const armorDestruction = destroyArmor(
    defender,
    (plan.effect("active_acdmg_physical-perw") / 100) *
      ((physical.min + physical.max) / 2),
  );

  const raw = strength * blockFactor;

  const reduced = pierced
    ? raw
    : armorReduced(raw, armorAgainst(defender, attacker));

  const share = physicalAbsorbShare(attacker, defender);

  if (share <= 0 || reduced <= 0) {
    return { rolled, strength, armorDestruction, taken: reduced, absorbed: 0 };
  }

  const absorbed = absorbFrom(
    reduced,
    share,
    defender.absorbLeft,
    puncture(attacker),
  );

  defender.absorbLeft -= absorbed.absorbed;

  return {
    rolled,
    strength,
    armorDestruction,
    taken: absorbed.damage,
    absorbed: absorbed.absorbed,
  };
};

const NO_ELEMENTAL_DAMAGE: ElementalDamage = { fire: 0, frost: 0, light: 0 };

export const magicDamage = (
  hit: Hit,
  pierced: boolean,
  blockFactor: number,
) => {
  const { attacker, defender, plan } = hit;
  const armor = MAGIC_ARMOR_FACTOR * armorAgainst(defender, attacker);
  const lightCharger = attacker.combatant.light.max > 0;

  const addLightAttacks = (count: number) =>
    attacker.lightAttacks.set(
      defender.index,
      (attacker.lightAttacks.get(defender.index) ?? 0) + count,
    );

  if (lightCharger)
    addLightAttacks(plan.effect("active_add_light_cumulaction"));

  const strength = magicStrength(hit);

  if (lightCharger) addLightAttacks(1);

  const armored = (value: number) =>
    value <= 0
      ? 0
      : pierced
        ? value * blockFactor
        : armorReduced(value * blockFactor, armor);

  const fire = armored(strength.fire);
  const frost = armored(strength.frost);
  const light = armored(strength.light);
  const magic = fire + frost + light;

  if (magic <= 0) {
    return { strength, taken: NO_ELEMENTAL_DAMAGE, absorbed: 0 };
  }

  const absorbed = absorbFrom(
    magic,
    MAGIC_ABSORB_SHARE,
    defender.absorbMagicLeft,
    puncture(attacker),
  );

  defender.absorbMagicLeft -= absorbed.absorbed;

  const kept = absorbed.damage / magic;

  const resisted = (value: number, element: Element) =>
    value *
    kept *
    (1 -
      resistanceReduction(
        elementResistance(defender, element) - puncture(attacker),
      ));

  return {
    strength,
    absorbed: absorbed.absorbed,
    taken: {
      fire: resisted(fire, "fire"),
      frost: resisted(frost, "frost"),
      light: resisted(light, "light"),
    },
  };
};
