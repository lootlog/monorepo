import {
  BATTLE_MASTERY_SLOTS,
  type BattleMastery,
  NORMAL_ATTACK,
  STEP_FORWARD,
} from "@lootlog/domain/battle-mastery";
import type {
  BattleTactics,
  TacticCondition,
  TacticFallback,
} from "@lootlog/domain/battle-tactics";
import { fightSeed, seededRandom } from "./fight-random";
import { nextTask, setupOf, type Fighters } from "./fight-run";
import { simulateFight } from "./fight-simulator";
import type { TacticRuleStep, TacticStep } from "./fight-skills";
import type { FighterProfile } from "./fighter-profile";

export type MasteryProposal = {
  readonly mastery: BattleMastery;
  readonly tactics: BattleTactics;
  readonly winRate: number;
  readonly currentWinRate: number;
  readonly improves: boolean;
  readonly runs: number;
};

type Candidate = {
  readonly queue: readonly TacticStep[];
  readonly repeat: boolean;
  readonly rules: readonly TacticRuleStep[];
  readonly fallback: TacticFallback;
};

const SEARCH_RUNS = 200;

const CONFIRM_RUNS = 2000;

const SEARCH_CANDIDATES = 120;

const MEANINGFUL_GAIN = 0.01;

const SLICE_MS = 12;

const MY_TEAM = 0;

const HP_TIEBREAK_WEIGHT = 0.01;

const PERCENT_STEP = 10;

const COMBO_STEP = 1;

const RESOURCE_STEP = 20;

const actionOf = (step: TacticStep) => {
  if (step === "attack") return NORMAL_ATTACK;

  return step === "step" ? STEP_FORWARD : step.id;
};

const withCandidate = (
  profile: FighterProfile,
  { queue, repeat, rules, fallback }: Candidate,
): FighterProfile => ({
  ...profile,
  mastery: { steps: queue, repeat },
  tactics: { ...profile.tactics, rules, fallback },
});

const scoreOf = async (
  fighters: Fighters,
  candidate: Candidate,
  runs: number,
  seed: number,
  signal: AbortSignal,
) => {
  const setup = setupOf({
    ...fighters,
    mine: withCandidate(fighters.mine, candidate),
  });

  let wins = 0;
  let margin = 0;
  let sliceEnd = performance.now() + SLICE_MS;

  for (let run = 0; run < runs; run += 1) {
    const result = simulateFight(setup, seededRandom(fightSeed(seed, run)));

    if (result.winner === MY_TEAM) wins += 1;

    margin += result.fighters.reduce(
      (total, fighter, index) =>
        total +
        (fighter.team === MY_TEAM ? 1 : -1) *
          (fighter.hpLeft / (setup.teams.flat()[index]?.hp ?? 1)),
      0,
    );

    if (performance.now() > sliceEnd) {
      await nextTask();

      if (signal.aborted) return null;

      sliceEnd = performance.now() + SLICE_MS;
    }
  }

  return {
    winRate: wins / runs,
    score: (wins + HP_TIEBREAK_WEIGHT * margin) / runs,
  };
};

const pick = <Entry>(entries: readonly Entry[], random: () => number) =>
  entries[Math.floor(random() * entries.length)];

const nudged = (
  condition: TacticCondition,
  direction: number,
): TacticCondition => {
  switch (condition.kind) {
    case "ownHp":
    case "enemyHp":
      return {
        ...condition,
        percent: Math.min(
          100,
          Math.max(0, condition.percent + direction * PERCENT_STEP),
        ),
      };
    case "combo":
      return {
        ...condition,
        atLeast: Math.max(0, condition.atLeast + direction * COMBO_STEP),
      };
    case "mana":
    case "energy":
      return {
        ...condition,
        atLeast: Math.max(0, condition.atLeast + direction * RESOURCE_STEP),
      };
    case "ownTurn":
      return {
        ...condition,
        atMost: Math.max(1, condition.atMost + direction),
      };
    default:
      return condition;
  }
};

const isTunable = (condition: TacticCondition) =>
  nudged(condition, 1) !== condition;

const mutateRules = (
  rules: readonly TacticRuleStep[],
  random: () => number,
): readonly TacticRuleStep[] | null => {
  const tunable = rules.flatMap((rule, ruleIndex) =>
    rule.groups.flatMap((group, groupIndex) =>
      group.flatMap((condition, conditionIndex) =>
        isTunable(condition) ? [{ ruleIndex, groupIndex, conditionIndex }] : [],
      ),
    ),
  );

  const target = pick(tunable, random);

  if (!target) return null;

  const direction = random() < 0.5 ? -1 : 1;

  return rules.map((rule, ruleIndex) =>
    ruleIndex !== target.ruleIndex
      ? rule
      : {
          ...rule,
          groups: rule.groups.map((group, groupIndex) =>
            groupIndex !== target.groupIndex
              ? group
              : group.map((condition, conditionIndex) =>
                  conditionIndex === target.conditionIndex
                    ? nudged(condition, direction)
                    : condition,
                ),
          ),
        },
  );
};

const mutateQueue = (
  queue: readonly TacticStep[],
  pool: readonly TacticStep[],
  random: () => number,
): readonly TacticStep[] => {
  const next = [...queue];
  const at = Math.floor(random() * next.length);
  const step = pick(pool, random) ?? "attack";
  const roll = random();

  if (next.length === 0 || (roll < 0.3 && next.length < BATTLE_MASTERY_SLOTS)) {
    next.splice(Math.floor(random() * (next.length + 1)), 0, step);
  } else if (roll < 0.5 && next.length > 1) {
    next.splice(at, 1);
  } else if (roll < 0.75) {
    next[at] = step;
  } else {
    const other = Math.floor(random() * next.length);
    const swapped = next[at];

    next[at] = next[other] ?? step;
    next[other] = swapped ?? step;
  }

  return next;
};

const mutate = (
  candidate: Candidate,
  pool: readonly TacticStep[],
  random: () => number,
): Candidate => {
  const rules = random() < 0.25 ? mutateRules(candidate.rules, random) : null;

  return rules
    ? { ...candidate, rules }
    : { ...candidate, queue: mutateQueue(candidate.queue, pool, random) };
};

const startingQueue = (
  profile: FighterProfile,
  pool: readonly TacticStep[],
): readonly TacticStep[] => {
  const current = profile.mastery.steps.filter((step) => step !== null);

  return current.length > 0 ? current : pool;
};

const sameCandidate = (left: Candidate, right: Candidate) =>
  JSON.stringify(left.queue.map(actionOf)) ===
    JSON.stringify(right.queue.map(actionOf)) &&
  JSON.stringify(left.rules.map((rule) => rule.groups)) ===
    JSON.stringify(right.rules.map((rule) => rule.groups));

export const optimizeMastery = async (
  fighters: Fighters,
  options: {
    readonly seed: number;
    readonly signal: AbortSignal;
    readonly onProgress: (share: number) => void;
  },
): Promise<MasteryProposal | null> => {
  const { signal, seed } = options;
  const profile = fighters.mine;
  const pool: readonly TacticStep[] = ["attack", ...profile.tactics.actives];
  const random = seededRandom(seed);

  const current: Candidate = {
    queue: profile.mastery.steps.filter((step) => step !== null),
    repeat: profile.mastery.repeat,
    rules: profile.tactics.rules,
    fallback: profile.tactics.fallback,
  };

  let best: Candidate = {
    ...current,
    fallback: "queue",
    queue: startingQueue(profile, pool),
    repeat: true,
  };

  let bestScore = await scoreOf(fighters, best, SEARCH_RUNS, seed, signal);

  if (!bestScore) return null;

  for (let tried = 0; tried < SEARCH_CANDIDATES; tried += 1) {
    const candidate = mutate(best, pool, random);

    if (!sameCandidate(candidate, best)) {
      const score = await scoreOf(
        fighters,
        candidate,
        SEARCH_RUNS,
        seed,
        signal,
      );

      if (!score) return null;

      if (score.score > bestScore.score) {
        best = candidate;
        bestScore = score;
      }
    }

    options.onProgress((tried + 1) / (SEARCH_CANDIDATES + 2));
  }

  const confirmSeed = seed + 1;

  const confirmed = await scoreOf(
    fighters,
    best,
    CONFIRM_RUNS,
    confirmSeed,
    signal,
  );

  const baseline = await scoreOf(
    fighters,
    current,
    CONFIRM_RUNS,
    confirmSeed,
    signal,
  );

  if (!confirmed || !baseline) return null;

  options.onProgress(1);

  return {
    mastery: { actions: best.queue.map(actionOf), repeat: true },
    tactics: {
      rules: best.rules.map(({ step, groups }) => ({
        action: actionOf(step),
        groups,
      })),
      fallback: best.fallback,
    },
    winRate: confirmed.winRate,
    currentWinRate: baseline.winRate,
    improves: confirmed.winRate - baseline.winRate >= MEANINGFUL_GAIN,
    runs: CONFIRM_RUNS,
  };
};
