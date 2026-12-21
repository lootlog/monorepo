import { practiceStyle } from "./fight-styles";
import { expectedThreat, waitFor } from "./fight-opponent-model";
import {
  isComboFinisher,
  type ActiveSkill,
  type TacticStep,
} from "./fight-skills";
import {
  createState,
  healthShare,
  isImmune,
  type FighterState,
} from "./fight-state";
import {
  canRescue,
  healsItself,
  takeable,
  type TacticView,
} from "./fight-tactics";

export const projectedEnemy = (actor: FighterState, enemy: FighterState) => {
  const model = actor.opponentModel;
  const estimate = model?.estimate ?? model?.prior;

  if (!model || !estimate) return;

  const projected = createState(
    model.style ? practiceStyle(estimate, model.style) : estimate,
    enemy.team,
    enemy.index,
  );

  projected.hp = Math.max(
    1,
    Math.round((healthShare(enemy) * estimate.hp) / 100),
  );
  projected.levelAdvantage = actor.levelAdvantage;
  projected.moves = enemy.moves;
  projected.stepsForward = enemy.stepsForward;
  projected.stunned = enemy.stunned;
  projected.armorLost = model.broken ? estimate.armor : model.armorLost;
  projected.energy = model.energy;
  projected.mana = model.mana;
  projected.absorbLeft = model.absorb;
  projected.absorbMagicLeft = model.absorbMagic;
  projected.buffs = enemy.buffs
    .filter((buff) => buff.source === actor.index)
    .map((buff) => ({ ...buff }));

  for (const skill of estimate.tactics.actives) {
    const cast = model.casts.get(skill.id);

    if (!cast) continue;

    const left = waitFor(cast, enemy.moves) ?? 0;

    if (left > 0) projected.cooldowns.set(skill, left);
  }

  return projected;
};

export const usableAlternative = (
  actor: FighterState,
  enemy: FighterState,
  skill: ActiveSkill,
) => {
  if (isComboFinisher(skill) && !actor.comboPoints) return false;

  if (skill.effects.has("immunity_to_dmg") && isImmune(actor)) return false;

  if (skill.effects.has("stun") && enemy.stunned) return false;

  return !healsItself(skill) || actor.hp !== actor.combatant.hp;
};

export const alternatives = (view: TacticView, chosen: TacticStep) => {
  const { actor, enemy } = view;

  if (!enemy || isImmune(enemy) || chosen === "step") return;

  const urgent = expectedThreat(actor, enemy) >= actor.hp;

  if (
    !urgent &&
    (actor.combatant.tactics.policy?.planAhead !== "closing" ||
      actor.moves % 2 !== 0 ||
      (healthShare(actor) > 35 && healthShare(enemy) > 35))
  )
    return;

  const choices: TacticStep[] = [chosen];

  for (const skill of takeable(view)) {
    if (skill === chosen || skill === "step" || skill === "attack") continue;

    if (!usableAlternative(actor, enemy, skill)) continue;

    if (canRescue(skill)) choices.splice(1, 0, skill);
    else if (skill.attacks) choices.push(skill);
  }

  return choices.length > 1 ? choices.slice(0, 3) : undefined;
};
