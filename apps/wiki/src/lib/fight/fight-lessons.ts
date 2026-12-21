import { usableAlternative } from "./fight-lookahead";
import type { DuelLesson, TacticStep } from "./fight-skills";
import { healthShare, isImmune, type FighterState } from "./fight-state";
import { takeable, type TacticView } from "./fight-tactics";

export type PracticeDecision = {
  readonly move: number;
  readonly choices: readonly DuelLesson[];
};

export type PracticeReview = {
  readonly seat: number;
  readonly observe?: (decision: PracticeDecision) => void;
  readonly branch?: {
    readonly move: number;
    readonly seed: number;
    readonly lesson?: DuelLesson;
  };
};

const band = (fighter: FighterState) =>
  Math.max(0, Math.ceil(healthShare(fighter) / 25) - 1);

const actionOf = (step: TacticStep) =>
  step === "attack" || step === "step" ? step : step.id;

export const decisionAlternatives = (view: TacticView, selected: TacticStep) =>
  takeable(view).filter((step) => {
    if (step === selected || step === "step") return false;

    if (step === "attack") return !view.enemy || !isImmune(view.enemy);

    if (view.enemy && isImmune(view.enemy) && !step.selfCast) return false;

    return (
      view.enemy !== null && usableAlternative(view.actor, view.enemy, step)
    );
  });

export const reviewDecision = (
  view: TacticView,
  selected: TacticStep,
  review?: PracticeReview,
) => {
  const { actor, enemy } = view;

  if (!enemy) return selected;
  const action = actionOf(selected);

  if (action === "step") return selected;
  const healthBand = band(actor);
  const enemyBand = band(enemy);
  const practice = review?.seat === actor.index ? review : undefined;
  const branch = practice?.branch;

  const lesson = branch
    ? branch.move === actor.moves
      ? branch.lesson
      : undefined
    : actor.combatant.tactics.policy?.lesson;

  if (practice?.observe) {
    const choices = decisionAlternatives(view, selected).flatMap((step) => {
      const replacement = actionOf(step);

      return replacement === "step"
        ? []
        : [{ action, replacement, healthBand, enemyBand }];
    });

    if (choices.length) practice.observe({ move: actor.moves, choices });
  }

  if (
    !lesson ||
    lesson.action !== action ||
    lesson.healthBand !== healthBand ||
    lesson.enemyBand !== enemyBand
  )
    return selected;

  return (
    decisionAlternatives(view, selected).find(
      (step) => actionOf(step) === lesson.replacement,
    ) ?? selected
  );
};
