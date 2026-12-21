import { expectedThreat, withinReach } from "./fight-opponent-model";
import { bandageFits } from "./fight-cast";
import {
  isComboFinisher,
  skillCost,
  type ActiveSkill,
  type AiPolicy,
  type TacticStep,
} from "./fight-skills";
import { healthShare, isImmune, type FighterState } from "./fight-state";
import type { TacticView } from "./fight-tactics";

const isSkill = (step: TacticStep): step is ActiveSkill =>
  step !== "attack" && step !== "step";

const affordableAlongside = (
  actor: FighterState,
  reserved: ActiveSkill,
  step: ActiveSkill,
) => {
  if (step === reserved || step.resource !== reserved.resource) return true;

  const regen =
    reserved.resource === "mana"
      ? actor.combatant.passives.manaGain
      : actor.combatant.energyGain;

  if (regen === 0 && actor[reserved.resource] < reserved.cost) return true;

  return (
    skillCost(actor, step) <=
    Math.max(0, actor[reserved.resource] + regen - reserved.cost)
  );
};

const reserveFor = (actor: FighterState, id: number | undefined) => {
  if (id === undefined) return;

  const skill = actor.combatant.tactics.actives.find(
    (active) => active.id === id,
  );

  if (!skill || (actor.cooldowns.get(skill) ?? 0) > 1) return;

  if (!bandageFits(actor, skill)) return;

  if (skill.cost > actor.combatant[skill.resource]) return;

  return skill;
};

export const plannedCandidates = (
  { actor, enemy }: TacticView,
  candidates: TacticStep[],
  policy: AiPolicy,
) => {
  if (actor.combatant.tactics.aiDepth !== "deep") return candidates;

  const immune = enemy && isImmune(enemy);
  const reserved = reserveFor(actor, policy.reserve);

  if (!immune && !reserved) return candidates;

  const allowed = candidates.filter((step) => {
    if (!isSkill(step)) return true;

    if (immune && !step.selfCast) return false;

    if (step.id === policy.rescue && expectedThreat(actor, enemy) >= actor.hp)
      return true;

    return !reserved || affordableAlongside(actor, reserved, step);
  });

  return allowed.length > 0 ? allowed : candidates;
};

export const rescueAction = (
  { actor, enemy }: TacticView,
  candidates: TacticStep[],
  policy: AiPolicy,
) => {
  if (policy.rescue === undefined) return;

  const style = policy.adaptStyle ? actor.opponentModel?.style : undefined;
  const horizon = style === "aggressive" || style === "control" ? 2 : 1;

  if (expectedThreat(actor, enemy) * horizon < actor.hp) return;

  const skill = candidates.find(
    (step): step is ActiveSkill => isSkill(step) && step.id === policy.rescue,
  );

  if (!skill || (isComboFinisher(skill) && !actor.comboPoints)) return;

  if (skill.effects.has("immunity_to_dmg") && isImmune(actor)) return;

  if (skill.effects.has("stun") && enemy?.stunned) return;

  return skill;
};

export const canPress = ({ actor, enemy }: TacticView, policy: AiPolicy) =>
  enemy !== null &&
  !isImmune(enemy) &&
  ((policy.pressBelow !== undefined &&
    healthShare(enemy) <= policy.pressBelow) ||
    (policy.adaptStyle &&
      (actor.opponentModel?.style === "defensive" ||
        actor.opponentModel?.style === "conserve") &&
      healthShare(enemy) <= 35) ||
    withinReach(actor, enemy));
