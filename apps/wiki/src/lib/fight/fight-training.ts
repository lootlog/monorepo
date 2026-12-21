import { compareMoves } from "./fight-comparison";
import { textSeed } from "./fight-random";
import { continuationState } from "./fight-simulator";
import {
  actionOf,
  availabilityOf,
  type ActionPlan,
  type TacticStep,
} from "./fight-skills";
import type { FighterState } from "./fight-state";
import type { TacticView } from "./fight-tactics";

export type TrainingDecision = {
  readonly actor: FighterState;
  readonly enemy: FighterState;
  readonly starter: number;
  readonly selected: TacticStep;
  readonly choices: readonly TacticStep[];
  readonly seed: number;
};

export const trainingDecision = (
  { actor, enemy, reach }: TacticView,
  plan: ActionPlan | "step",
  starter: number,
  seed: number,
): TrainingDecision | undefined => {
  if (!enemy) return;

  const selected = plan === "step" ? "step" : (plan.skill ?? "attack");
  const steps: TacticStep[] = ["attack", ...actor.combatant.tactics.actives];

  if (!reach.reachesEnemy) steps.push("step");

  const choices = steps.filter(
    (step) =>
      actionOf(step) !== actionOf(selected) &&
      availabilityOf(actor, step, reach) === "take",
  );

  if (!choices.length) return;

  return {
    actor: continuationState(actor),
    enemy: continuationState(enemy),
    starter,
    selected,
    choices,
    seed: textSeed(`turn|${seed}|${actor.index}|${actor.moves}`),
  };
};

export const trainTurn = (
  { actor, enemy, starter, selected, choices, seed }: TrainingDecision,
  action: number,
) => {
  const choice = choices.find((step) => actionOf(step) === action);

  return choice
    ? compareMoves(actor, enemy, starter, selected, [choice], seed)
    : null;
};
