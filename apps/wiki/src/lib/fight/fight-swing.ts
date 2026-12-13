import { armorAgainst, armorReduced } from "./fight-defence";
import { chance, weakeningFactor } from "./fight-hit-effects";
import type { Rolls } from "./fight-random";
import {
  isImmune,
  MELEE,
  randomPick,
  reaches,
  roll,
  takeDamage,
  type FighterState,
} from "./fight-state";

const SWING_TARGETS = 3;

export type SwingHit = { readonly target: number; readonly damage: number };

export const swingAt = (
  attacker: FighterState,
  others: readonly FighterState[],
  rolls: Rolls,
) => {
  const a = attacker.combatant;

  const targets = randomPick(
    others.filter((other) => other.alive && reaches(attacker, other)),
    SWING_TARGETS,
    rolls,
    "swingTarget",
  );

  return targets.map((other, index) => {
    const damage = isImmune(other)
      ? 0
      : Math.round(
          armorReduced(
            roll(rolls, "swingDamage", a.physical, index) *
              weakeningFactor(attacker, other),
            armorAgainst(other, attacker),
          ),
        );

    takeDamage(other, damage);
    attacker.damageDealt += damage;

    return { target: other.index, damage };
  });
};

export const swingsAround = (
  attacker: FighterState,
  defender: FighterState,
  rolls: Rolls,
) =>
  defender.alive &&
  MELEE.has(attacker.combatant.profession) &&
  chance(rolls, "swing", attacker.combatant.swingChance);
