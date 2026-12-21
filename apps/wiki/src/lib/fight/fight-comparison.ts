import { isArmorBroken } from "./fight-defence";
import { decisionAlternatives } from "./fight-lessons";
import { fightSeed } from "./fight-random";
import { finishDuelWith, fightOnce } from "./fight-simulator";
import {
  actionOf,
  skillCost,
  type TacticStep,
  type SkillTerms,
} from "./fight-skills";
import { healthShare, type FighterState } from "./fight-state";
import { healsItself, type TacticView } from "./fight-tactics";
import type { FightSetup } from "./fight-events";
import { regressionProbability } from "./paired-probability";

type MoveOutcome = {
  action: number;
  cost: number;
  resource?: SkillTerms["resource"];
  ownAfter: number;
  enemyAfter: number;
  damage: number;
  armorLost: number;
  healing: number;
  wins: number;
  losses: number;
  gained: number;
  lost: number;
  verdict: "chosen" | "alternative" | "uncertain";
};

export type DecisionComparison = {
  turn: number;
  ownHp: number;
  enemyHp: number;
  runs: number;
  chosen: MoveOutcome;
  alternatives: MoveOutcome[];
};

const RUNS = 96;

const MAX_TURNS = 2;

const MAX_ALTERNATIVES = 2;

const TAIL_LIMIT = 0.05 / (2 * MAX_TURNS * MAX_ALTERNATIVES);

const priority = (
  step: TacticStep,
  actor: FighterState,
  enemy: FighterState,
) => {
  if (step === "attack" || step === "step") return 0;

  if (healsItself(step) && healthShare(actor) < 65) return 4;

  if (step.effects.has("active_acdmg_per") && !isArmorBroken(enemy)) return 3;

  return step.attacks ? 2 : 1;
};

const candidates = (
  view: TacticView,
  selected: TacticStep,
  enemy: FighterState,
) => {
  const available = decisionAlternatives(view, selected);

  const skills = available
    .filter((step) => step !== "attack")
    .sort(
      (a, b) => priority(b, view.actor, enemy) - priority(a, view.actor, enemy),
    );

  return available.includes("attack")
    ? [...skills.slice(0, 1), "attack" as const]
    : skills.slice(0, MAX_ALTERNATIVES);
};

const outcome = (actor: FighterState, step: TacticStep): MoveOutcome => {
  const skill = step === "attack" || step === "step" ? undefined : step;

  return {
    action: actionOf(step),
    cost: skill ? skillCost(actor, skill) : 0,
    resource: skill?.resource,
    ownAfter: 0,
    enemyAfter: 0,
    damage: 0,
    armorLost: 0,
    healing: 0,
    wins: 0,
    losses: 0,
    gained: 0,
    lost: 0,
    verdict: "uncertain",
  };
};

export const compareMoves = (
  actor: FighterState,
  enemy: FighterState,
  starter: number,
  selected: TacticStep,
  choices: TacticStep[],
  seed: number,
): DecisionComparison => {
  const chosen = outcome(actor, selected);
  const alternatives = choices.map((step) => outcome(actor, step));
  const baseline = new Set<number>();

  const measure = (step: TacticStep, result: MoveOutcome) => {
    for (let i = 0; i < RUNS; i++) {
      const trial = finishDuelWith(
        actor,
        enemy,
        starter,
        step,
        fightSeed(seed, i),
      );

      result.ownAfter += trial.ownAfter;
      result.enemyAfter += trial.enemyAfter;
      result.damage += trial.damage;
      result.healing += trial.healing;
      result.armorLost += trial.armorLost;

      const won = trial.winner === actor.team;

      if (won) result.wins++;

      if (trial.winner === enemy.team) result.losses++;

      if (result === chosen) {
        if (won) baseline.add(i);
      } else if (baseline.has(i) && !won) result.gained++;
      else if (!baseline.has(i) && won) result.lost++;
    }

    result.ownAfter /= RUNS;
    result.enemyAfter /= RUNS;
    result.damage = Math.round(result.damage / RUNS);
    result.healing = Math.round(result.healing / RUNS);
    result.armorLost = Math.round(result.armorLost / RUNS);

    const { gained, lost } = result;

    if (
      regressionProbability(Math.max(gained, lost), Math.min(gained, lost)) <
      TAIL_LIMIT
    )
      result.verdict = gained > lost ? "chosen" : "alternative";
  };

  measure(selected, chosen);
  choices.forEach((step, i) => {
    const entry = alternatives[i];

    if (entry) measure(step, entry);
  });

  return {
    turn: actor.moves + 1,
    ownHp: healthShare(actor),
    enemyHp: healthShare(enemy),
    runs: RUNS,
    chosen,
    alternatives,
  };
};

export const compareDecisions = (
  setup: FightSetup,
  replaySeed: number,
  seed: number,
) => {
  const comparisons: DecisionComparison[] = [];

  fightOnce(
    setup,
    replaySeed,
    undefined,
    true,
    undefined,
    (view, plan, _rule, _reason, starter) => {
      const { actor, enemy } = view;

      if (
        actor.index !== 0 ||
        !enemy ||
        plan === "step" ||
        comparisons.length >= MAX_TURNS
      )
        return;

      if (
        comparisons.length &&
        healthShare(actor) >= 65 &&
        healthShare(enemy) > 30
      )
        return;

      const selected = plan.skill ?? "attack";
      const choices = candidates(view, selected, enemy);

      if (!choices.length) return;

      comparisons.push(
        compareMoves(
          actor,
          enemy,
          starter,
          selected,
          choices,
          fightSeed(seed, comparisons.length * RUNS),
        ),
      );
    },
  );

  return comparisons;
};
