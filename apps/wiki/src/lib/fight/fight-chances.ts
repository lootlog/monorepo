import { type CritParts, critChances } from "./fight-crit";
import {
  physicalAuraBonus,
  lightRamp,
  MAGIC_ABSORB_SHARE,
  MAGIC_ARMOR_FACTOR,
  magicCritValue,
  physicalAbsorbShare,
  physicalCritValue,
} from "./fight-damage";
import {
  armorAgainst,
  type BlockParts,
  blockChance,
  blockParts,
  elementResistance,
  evadeChance,
  evadeParts,
  puncture,
  resistanceReduction,
} from "./fight-defence";
import { parryChance } from "./fight-hit-effects";
import { arrowBlockChance } from "./fight-passives";
import type { ActionPlan } from "./fight-skills";
import type { Element, FighterState } from "./fight-state";
import { damageScaleParts, pierceChance } from "./fight-strike";

export type EvadeChance = {
  readonly chance: number;
  readonly own: number;
  readonly lowered: number;
  readonly puncture: number;
  readonly points: number;
  readonly adrenaline: number;
  readonly reduction: number;
};

type ElementModifiers = {
  readonly element: Element;
  readonly critValue: number;
  readonly resistance: number;
};

type DamageModifiers = {
  readonly scaleLowered: number;
  readonly scaleRaised: number;
  readonly weakening: number;
  readonly critValue: number;
  readonly addedPhysical: number;
  readonly addedFire: number;
  readonly auraPhysical: number;
  readonly lightRamp: number;
  readonly armor: number;
  readonly magicArmor: number;
  readonly puncture: number;
  readonly absorb: number;
  readonly absorbShare: number;
  readonly absorbMagic: number;
  readonly absorbMagicShare: number;
  readonly elements: readonly ElementModifiers[];
};

export type StrikeChances = {
  readonly evade: EvadeChance | null;
  readonly parry: number;
  readonly arrowBlock: number;
  readonly block: number;
  readonly blockParts: BlockParts | null;
  readonly crit: number;
  readonly critParts: CritParts;
  readonly veryCrit: number;
  readonly offhandCrit: number | null;
  readonly pierce: number;
  readonly pierceLowered: number;
  readonly pierceBlock: number;
  readonly counter: number;
  readonly damage: DamageModifiers;
};

const percent = (share: number) => share * 100;

const ELEMENTS: readonly Element[] = ["fire", "frost", "light"];

const damageModifiers = (
  attacker: FighterState,
  defender: FighterState,
  plan: ActionPlan,
): DamageModifiers => {
  const a = attacker.combatant;
  const scale = damageScaleParts(attacker, defender, plan);
  const pierced = puncture(attacker);
  const armor = armorAgainst(defender, attacker);

  return {
    scaleLowered: scale.lowered,
    scaleRaised: scale.raised,
    weakening: percent(1 - scale.weakening),
    critValue: physicalCritValue(attacker, defender),
    addedPhysical: plan.effect("adddmg_physical-perw"),
    addedFire: plan.effect("adddmg_fire-perw"),
    auraPhysical: physicalAuraBonus(attacker),
    lightRamp: a.light.max > 0 ? percent(lightRamp(attacker, defender)) : 0,
    armor,
    magicArmor: MAGIC_ARMOR_FACTOR * armor,
    puncture: percent(pierced),
    absorb: defender.absorbLeft,
    absorbShare: percent(physicalAbsorbShare(attacker, defender)),
    absorbMagic: defender.absorbMagicLeft,
    absorbMagicShare: percent(MAGIC_ABSORB_SHARE),
    elements: ELEMENTS.flatMap((element) =>
      a[element].max > 0
        ? [
            {
              element,
              critValue: magicCritValue(
                attacker,
                defender,
                a.critMagicBonus[element],
              ),
              resistance: percent(
                resistanceReduction(
                  elementResistance(defender, element) - pierced,
                ),
              ),
            },
          ]
        : [],
    ),
  };
};

export const strikeChances = (
  attacker: FighterState,
  defender: FighterState,
  plan: ActionPlan,
): StrikeChances => {
  const a = attacker.combatant;
  const d = defender.combatant;
  const evadeReduction = plan.effect("active_decevade_per");
  const blockReduction = plan.effect("active_decblock_per");
  const evade = evadeParts(defender, attacker);
  const main = critChances(attacker, defender, a.critChance);
  const pierce = pierceChance(attacker);

  return {
    evade: evade && {
      ...evade,
      reduction: evadeReduction,
      chance: percent(evadeChance(defender, attacker, evadeReduction)),
    },
    parry: parryChance(attacker, defender),
    arrowBlock: arrowBlockChance(attacker, defender),
    block: percent(blockChance(defender, attacker, blockReduction)),
    blockParts: blockParts(defender, attacker, blockReduction),
    crit: main.crit,
    critParts: main.parts,
    veryCrit: main.veryCrit,
    offhandCrit:
      a.offhand.max > 0
        ? critChances(attacker, defender, a.offhandCritChance).crit
        : null,
    pierce,
    pierceLowered: a.pierce - pierce,
    pierceBlock: d.pierceBlock,
    counter: defender.stunned ? 0 : d.counterChance,
    damage: damageModifiers(attacker, defender, plan),
  };
};
