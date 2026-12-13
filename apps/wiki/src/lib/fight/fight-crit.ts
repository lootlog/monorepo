import { LEVEL_CAP_FOR_CHANCES } from "./fight-defence";
import { chance } from "./fight-hit-effects";
import type { RollKind, Rolls } from "./fight-random";
import { buffTotal } from "./fight-skills";
import { isBelow, type FighterState } from "./fight-state";

const LEVEL_GAP_GRACE = 5;

const CRIT_PER_LEVEL = 3;

const CRIT_VALUE_PER_LEVEL = 10;

const MAX_CRIT_VALUE_GAIN = 300;

export const MIN_CRIT_CHANCE = 1;

const VERY_CRIT_FACTOR = 1.75;

const levelGap = (attacker: FighterState, defender: FighterState) => {
  if (!attacker.levelAdvantage) return 0;

  const gap =
    Math.min(attacker.combatant.level, LEVEL_CAP_FOR_CHANCES) -
    Math.min(defender.combatant.level, LEVEL_CAP_FOR_CHANCES);

  return Math.sign(gap) * Math.max(Math.abs(gap) - LEVEL_GAP_GRACE, 0);
};

export const critValueShift = (
  attacker: FighterState,
  defender: FighterState,
) =>
  Math.min(
    MAX_CRIT_VALUE_GAIN,
    levelGap(attacker, defender) * CRIT_VALUE_PER_LEVEL,
  ) - defender.combatant.critValueReduction;

const critParts = (
  attacker: FighterState,
  defender: FighterState,
  ownChance: number,
) => {
  const { lastCrit } = attacker.combatant.passives;

  return {
    own: ownChance,
    skills: buffTotal(attacker, "active_crit", "active_crit-allies"),
    levelGap: levelGap(attacker, defender) * CRIT_PER_LEVEL,
    disturbed: buffTotal(attacker, "disturb_crit", "stinkbomb_crit"),
    reduction: defender.combatant.critReduction,
    finishing: isBelow(defender, lastCrit) ? lastCrit.value : 0,
  };
};

export type CritParts = ReturnType<typeof critParts>;

export const critChances = (
  attacker: FighterState,
  defender: FighterState,
  ownChance: number,
) => {
  const parts = critParts(attacker, defender, ownChance);
  const ownCritChance = parts.own + parts.skills + parts.levelGap;

  return {
    parts,
    veryCrit:
      (attacker.combatant.legendary.verycrit *
        Math.max(0, ownCritChance + parts.finishing)) /
      100,
    crit:
      Math.max(
        MIN_CRIT_CHANCE,
        ownCritChance - parts.disturbed - parts.reduction,
      ) + parts.finishing,
  };
};

export const rollCrit = (
  attacker: FighterState,
  defender: FighterState,
  ownChance: number,
  rolls: Rolls,
  kinds: { readonly crit: RollKind; readonly veryCrit: RollKind },
) => {
  const chances = critChances(attacker, defender, ownChance);
  const veryCrit = chance(rolls, kinds.veryCrit, chances.veryCrit);
  const crit = veryCrit || rolls(kinds.crit) < chances.crit / 100;

  return {
    crit,
    veryCrit,
    strength: veryCrit ? VERY_CRIT_FACTOR : crit ? 1 : 0,
  };
};
