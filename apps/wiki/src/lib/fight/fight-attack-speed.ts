import { buffSum } from "./fight-skills";
import { isBelow, type FighterState } from "./fight-state";
import { clamp } from "es-toolkit";

const SLOW_FLOOR_FACTOR = 3;

const strongestEnemySlow = (state: FighterState) => {
  let strongest = 0;
  let source: number | null = null;

  for (const [index, value] of state.slowBySource) {
    if (value > strongest) {
      strongest = value;
      source = index;
    }
  }

  return { value: strongest, source };
};

const SPEED_BUFF_KEYS = ["sa_per", "sa2_per", "aura-sa_per", "critsa"] as const;

const SLOW_BUFF_KEYS = ["allslow_per", "lightshield_slow"] as const;

export const ATTACK_SPEED_BUFF_KEYS: ReadonlySet<string> = new Set([
  ...SPEED_BUFF_KEYS,
  ...SLOW_BUFF_KEYS,
]);

export type AttackSpeedParts = {
  readonly base: number;
  readonly speedBonusPercent: number;
  readonly adrenalinePercent: number;
  readonly skillSlowPercent: number;
  readonly critSlowPercent: number;
  readonly slowResistance: number;
  readonly poisonSlow: number;
  readonly frostSlow: number;
  readonly weaponSlow: number;
  readonly enemySlow: number;
  readonly enemySlowSource: number | null;
  readonly floored: boolean;
  readonly attackTime: number;
};

export const attackSpeedParts = (state: FighterState): AttackSpeedParts => {
  const { attackSpeed, slowReduction, passives } = state.combatant;

  const speedBonusPercent = buffSum(state, SPEED_BUFF_KEYS);

  const adrenalinePercent = isBelow(state, passives.adrenalinSpeed)
    ? passives.adrenalinSpeed.value
    : 0;

  const skillSlowPercent = buffSum(state, SLOW_BUFF_KEYS);

  const critSlowPercent = state.critSlowTurns > 0 ? state.critSlowValue : 0;

  const additive =
    (speedBonusPercent + adrenalinePercent - skillSlowPercent) / 100 -
    critSlowPercent / 100;

  const reduction = clamp(slowReduction, 0, 100) / 100;

  const poisonSlow = state.poison ? state.poison.slow * (1 - reduction) : 0;

  const frostSlow = state.frostSlow
    ? state.frostSlow.slow *
      (1 +
        (state.frostSlow.boostTurnsLeft > 0 ? state.frostSlow.boost : 0) -
        reduction)
    : 0;

  const weaponSlow =
    state.poison?.source === state.frostSlow?.source
      ? Math.max(poisonSlow, frostSlow)
      : poisonSlow + frostSlow;

  const strongest = strongestEnemySlow(state);
  const enemySlow = strongest.value * (1 - reduction);
  const modified = attackSpeed * (1 + additive) - weaponSlow - enemySlow;
  const floor = SLOW_FLOOR_FACTOR / attackSpeed;
  const time = 1 / Math.max(modified, 1e-9);

  return {
    base: attackSpeed,
    speedBonusPercent,
    adrenalinePercent,
    skillSlowPercent,
    critSlowPercent,
    slowResistance: reduction * 100,
    poisonSlow,
    frostSlow,
    weaponSlow,
    enemySlow,
    enemySlowSource: strongest.source,
    floored: time > floor,
    attackTime: Math.min(time, floor),
  };
};

export const attackTime = (state: FighterState) =>
  attackSpeedParts(state).attackTime;
