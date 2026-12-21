import {
  BATTLE_MASTERY_SLOTS,
  type BattleMastery,
} from "@lootlog/domain/battle-mastery";
import { uniqBy } from "es-toolkit";
import {
  type BattleTactics,
  TACTIC_RULE_LIMIT,
  type TacticCondition,
  type TacticFallback,
  tacticsOf,
} from "@lootlog/domain/battle-tactics";
import { seededRandom } from "./fight-random";
import { type Fighters, isClearlyAhead } from "./fight-run";
import type { FightScorer, FightSettler } from "./fight-scorer";
import {
  actionOf,
  type ActiveSkill,
  type TacticRuleStep,
  type TacticStep,
} from "./fight-skills";
import type { FighterProfile } from "./fighter-profile";
import { withoutDeadRules } from "./tactic-rule-pruning";
import { tacticTemplatesFor } from "./tactic-templates";

export type MasteryProposal = {
  readonly mastery: BattleMastery;
  readonly tactics: BattleTactics;
  readonly winRate: number;
  readonly currentWinRate: number;
  readonly improves: boolean;
  readonly isBetter: boolean;
  readonly runs: number;
  readonly variants: number;
  readonly simulations: number;
};

type Candidate = {
  readonly queue: readonly TacticStep[];
  readonly repeat: boolean;
  readonly rules: readonly TacticRuleStep[];
  readonly fallback: TacticFallback;
};

export const TACTIC_FALLBACKS: readonly TacticFallback[] = ["queue", "ai"];

const SEARCH_RUNS = 200;

const CONFIRM_RUNS = 2000;

const GENERATIONS = 24;

const GENERATION_SIZE = 8;

const RULE_MOVE_SHARE = 0.45;

const DOUBLE_MOVE_SHARE = 0.3;

const MEANINGFUL_GAIN = 0.01;

const PERCENT_STEP = 10;

const COMBO_STEP = 1;

const RESOURCE_STEP = 20;

const RULE_CONDITIONS: readonly TacticCondition[] = [
  { kind: "ownHp", below: true, percent: 50 },
  { kind: "ownHp", below: false, percent: 70 },
  { kind: "enemyHp", below: true, percent: 30 },
  { kind: "enemyHp", below: false, percent: 50 },
  { kind: "combo", atLeast: 3 },
  { kind: "mana", atLeast: 60 },
  { kind: "energy", atLeast: 60 },
  { kind: "ownTurn", atMost: 1 },
  { kind: "skillBuff", active: false },
  { kind: "skillDebuff", active: false },
  { kind: "enemyPoisoned", active: false },
  { kind: "ownDamageOverTime", active: true },
  { kind: "enemyInMelee", active: true },
  { kind: "enemyInMelee", active: false },
  { kind: "enemyAbsorb", active: true },
];

const withCandidate = (
  profile: FighterProfile,
  { queue, repeat, rules, fallback }: Candidate,
): FighterProfile => ({
  ...profile,
  mastery: { steps: queue, repeat },
  tactics: { ...profile.tactics, rules, fallback },
});

const pick = <Entry>(entries: readonly Entry[], random: () => number) =>
  entries[Math.floor(random() * entries.length)];

const nudged = (
  condition: TacticCondition,
  direction: number,
): TacticCondition => {
  switch (condition.kind) {
    case "previous":
    case "status":
      return { ...condition, active: !condition.active };
    case "parity":
      return { ...condition, even: !condition.even };
    case "compare": {
      const { amount, percent, resource } = condition;

      const step = percent
        ? PERCENT_STEP
        : resource === "combo" || resource === "distance" || resource === "turn"
          ? 1
          : RESOURCE_STEP;

      const limit = percent ? 100 : resource === "combo" ? 5 : 999_999;

      return {
        ...condition,
        amount: Math.min(limit, Math.max(0, amount + direction * step)),
      };
    }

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

const randomIndex = (length: number, random: () => number) =>
  Math.floor(random() * length);

const nudgedRules = (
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

type RuleDraft = Omit<TacticRuleStep, "source">;

const without = (rules: readonly RuleDraft[], at: number) =>
  rules.filter((_, index) => index !== at);

const inserted = (rules: readonly RuleDraft[], at: number, rule: RuleDraft) => [
  ...rules.slice(0, at),
  rule,
  ...rules.slice(at),
];

const renumbered = (rules: readonly RuleDraft[]) =>
  rules.map((rule, source) => ({ ...rule, source }));

const ruleKey = ({ step, groups }: RuleDraft) =>
  JSON.stringify([actionOf(step), groups]);

const bandageShare = (step: TacticStep) =>
  step === "attack" || step === "step"
    ? undefined
    : step.effects.get("bandage_per")?.value;

const canQueue = (step: TacticStep) => bandageShare(step) === undefined;

const healthGatedRule = (rule: RuleDraft): RuleDraft[] => {
  const share = bandageShare(rule.step);

  if (share === undefined) return [rule];

  const groups = rule.groups.filter((group) =>
    group.some(
      (condition) =>
        (condition.kind === "ownHp" &&
          condition.below &&
          condition.percent <= 100 - share) ||
        (condition.kind === "compare" &&
          !condition.enemy &&
          condition.resource === "hp" &&
          condition.percent &&
          (condition.operator === "<" ||
            condition.operator === "≤" ||
            condition.operator === "=") &&
          condition.amount <= 100 - share),
    ),
  );

  return groups.length ? [{ ...rule, groups }] : [];
};

const reachableRules = (rules: readonly RuleDraft[]) =>
  renumbered(
    withoutDeadRules(rules.flatMap(healthGatedRule), ({ step }) => step),
  );

const addedRule = (
  rules: readonly TacticRuleStep[],
  pool: readonly TacticStep[],
  templates: readonly RuleDraft[],
  random: () => number,
) => {
  const step = pick(pool, random);

  const spent = new Set(
    (step === "attack" || step === "step" || step === undefined
      ? pool
      : [step]
    ).flatMap((entry) =>
      entry === "attack" || entry === "step" ? [] : [entry.resource],
    ),
  );

  const condition = pick(
    RULE_CONDITIONS.filter(
      ({ kind }) => (kind !== "mana" && kind !== "energy") || spent.has(kind),
    ),
    random,
  );

  const known = new Set(rules.map(ruleKey));

  const rule =
    random() < 0.5
      ? pick(
          templates.filter((template) => !known.has(ruleKey(template))),
          random,
        )
      : step && condition && { step, groups: [[condition]] };

  if (!rule || known.has(ruleKey(rule)) || rules.length >= TACTIC_RULE_LIMIT) {
    return null;
  }

  return renumbered(
    inserted(rules, randomIndex(rules.length + 1, random), rule),
  );
};

const movedRule = (rules: readonly TacticRuleStep[], random: () => number) => {
  const from = randomIndex(rules.length, random);
  const to = randomIndex(rules.length, random);
  const rule = rules[from];

  return rule && from !== to
    ? renumbered(inserted(without(rules, from), to, rule))
    : null;
};

const mutateRules = (
  rules: readonly TacticRuleStep[],
  pool: readonly TacticStep[],
  templates: readonly RuleDraft[],
  random: () => number,
) => {
  const roll = random();

  if (roll < 0.4) return addedRule(rules, pool, templates, random);

  if (roll < 0.6) return nudgedRules(rules, random);

  if (roll < 0.8) return movedRule(rules, random);

  return rules.length > 0
    ? renumbered(without(rules, randomIndex(rules.length, random)))
    : null;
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

type Moves = {
  readonly queuePool: readonly TacticStep[];
  readonly pool: readonly TacticStep[];
  readonly templates: readonly RuleDraft[];
  readonly reactions: readonly RuleDraft[][];
  readonly random: () => number;
};

const mutate = (candidate: Candidate, moves: Moves): Candidate => {
  const { pool, templates, random } = moves;

  const rules =
    random() < RULE_MOVE_SHARE
      ? mutateRules(candidate.rules, pool, templates, random)
      : null;

  const next = rules
    ? { ...candidate, rules: reachableRules(rules) }
    : {
        ...candidate,
        queue: mutateQueue(candidate.queue, moves.queuePool, random),
      };

  return random() < DOUBLE_MOVE_SHARE ? mutate(next, moves) : next;
};

const startingQueue = (
  profile: FighterProfile,
  pool: readonly TacticStep[],
): readonly TacticStep[] => {
  const current = profile.mastery.steps
    .filter((step) => step !== null)
    .filter(canQueue);

  return current.length > 0 ? current : pool.slice(0, BATTLE_MASTERY_SLOTS);
};

const candidateKey = ({ queue, rules, fallback }: Candidate) =>
  JSON.stringify([queue.map(actionOf), rules.map(ruleKey), fallback]);

const reactiveStrategies = (actives: readonly ActiveSkill[]): RuleDraft[][] => {
  const variants: RuleDraft[][] = [];

  for (const step of actives) {
    const { effects } = step;

    const offer = (condition: TacticCondition) => {
      variants.push([{ step, groups: [[condition]] }]);
    };

    if (
      effects.has("doublecastcost_per") ||
      (effects.get("lowdmg_enemy")?.turns ?? 0) > 1
    ) {
      const previous = {
        kind: "previous",
        enemy: false,
        skillId: step.id,
        active: true,
      } as const;

      const follow = actives.find(
        (skill) =>
          skill !== step && skill.attacks && !skill.effects.has("combo-max"),
      );

      variants.push([
        { step: follow ?? "attack", groups: [[previous]] },
        { step, groups: [[{ ...previous, active: false }]] },
      ]);
      offer({ kind: "parity", enemy: false, even: false });
    }

    if (
      effects.has("active_acdmg_per") ||
      effects.has("active_acdmg_physical-perw")
    ) {
      offer({
        kind: "compare",
        enemy: true,
        resource: "armor",
        operator: ">",
        amount: 50,
        percent: true,
      });
    }

    if (effects.has("removedot-allies")) {
      for (const status of [
        "poison",
        "wound",
        "fire",
        "light",
        "injure",
        "anguish",
      ] as const) {
        offer({ kind: "status", enemy: false, status, active: true });
      }
    }

    if (effects.has("stun") || effects.has("freeze")) {
      offer({ kind: "status", enemy: true, status: "stun", active: false });
    }

    if (effects.has("dmg-target_fire-perw")) {
      offer({ kind: "status", enemy: true, status: "fire", active: false });
    }

    if (effects.has("slowfreeze_per")) {
      offer({ kind: "status", enemy: true, status: "frost", active: false });
    }

    if (effects.has("immunity_to_dmg")) {
      offer({ kind: "status", enemy: false, status: "immune", active: false });
    }

    if (effects.has("energyrestore_per") || effects.has("manarestore_per")) {
      offer({
        kind: "compare",
        enemy: false,
        resource: effects.has("manarestore_per") ? "mana" : "energy",
        operator: "<",
        amount: 25,
        percent: true,
      });
    }
  }

  return variants;
};

const personalStrategies = (
  start: Candidate,
  moves: Moves,
  fallbacks: readonly TacticFallback[],
) => {
  const variants: Candidate[] = [];
  const rules = start.rules.filter(({ step }) => canQueue(step));
  const healers = moves.pool.filter((step) => !canQueue(step));

  const offer = (
    fallback: TacticFallback,
    priority: readonly RuleDraft[],
    threshold = 65,
    offset = 0,
  ) => {
    const healing: RuleDraft[] = healers.map((step) => ({
      step,
      groups: [
        [
          {
            kind: "ownHp",
            below: true,
            percent: Math.min(threshold, 100 - (bandageShare(step) ?? 0)),
          },
        ],
      ],
    }));

    variants.push({
      ...start,
      fallback,
      rules: reachableRules([...healing, ...priority]).slice(
        0,
        TACTIC_RULE_LIMIT,
      ),
      queue:
        fallback === "ai"
          ? []
          : [...start.queue.slice(offset), ...start.queue.slice(0, offset)],
    });
  };

  for (const fallback of fallbacks) {
    for (const threshold of healers.length ? [65, 40, 55, 70] : [65]) {
      offer(fallback, rules, threshold);
      offer(fallback, [], threshold);
    }

    offer(fallback, [...rules].reverse());

    if (fallback === "queue") {
      for (
        let offset = 1;
        offset < Math.min(4, start.queue.length);
        offset += 1
      ) {
        offer(fallback, rules, 65, offset);
      }
    }
  }

  for (const priority of moves.reactions) {
    for (const fallback of fallbacks) offer(fallback, [...priority, ...rules]);
  }

  for (const step of moves.queuePool) {
    if (step === "attack" || step === "step") continue;

    for (const fallback of fallbacks) {
      offer(fallback, [
        { step, groups: [[{ kind: "ownTurn", atMost: 1 }]] },
        ...rules,
      ]);
    }

    if (!step.selfCast && fallbacks.includes("queue")) {
      offer("queue", [
        { step, groups: [[{ kind: "enemyHp", below: true, percent: 30 }]] },
        ...rules,
      ]);
    }
  }

  return uniqBy(variants, candidateKey);
};

export const optimizeMastery = async (
  unsettled: Fighters,
  options: {
    readonly seed: number;
    readonly fallbacks: readonly TacticFallback[];
    readonly score: FightScorer;
    readonly settle: FightSettler;
    readonly onProgress: (share: number) => void;
  },
): Promise<MasteryProposal | null> => {
  const { seed } = options;
  const fighters = await options.settle(unsettled);

  if (!fighters) return null;

  const profile = fighters.mine;
  const pool: readonly TacticStep[] = ["attack", ...profile.tactics.actives];
  const random = seededRandom(seed);

  const moves: Moves = {
    queuePool: pool.filter(canQueue),
    pool,
    random,
    reactions: reactiveStrategies(profile.tactics.actives),
    templates: tacticTemplatesFor(profile.tactics.actives).flatMap(
      ({ rule: { action, groups } }) => {
        const step = pool.find((entry) => actionOf(entry) === action);

        return step ? [{ step, groups }] : [];
      },
    ),
  };

  const scoreOf = (candidate: Candidate, runs: number, runSeed: number) =>
    options.score(
      { ...fighters, mine: withCandidate(fighters.mine, candidate) },
      runs,
      runSeed,
    );

  const current: Candidate = {
    queue: profile.mastery.steps.filter((step) => step !== null),
    repeat: profile.mastery.repeat,
    rules: profile.tactics.rules,
    fallback: profile.tactics.fallback,
  };

  const start: Candidate = {
    ...current,
    queue: startingQueue(profile, moves.queuePool),
    rules: reachableRules(current.rules),
    repeat: true,
  };

  const templated: Candidate = {
    ...start,
    rules: reachableRules(
      uniqBy([...start.rules, ...moves.templates], ruleKey),
    ).slice(0, TACTIC_RULE_LIMIT),
  };

  const strategies = personalStrategies(start, moves, options.fallbacks);
  const seen = new Set<string>();
  let best = start;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (let generation = 0; generation <= GENERATIONS; generation += 1) {
    const tried =
      generation === 0
        ? options.fallbacks.flatMap((fallback) => [
            { ...start, fallback },
            { ...templated, fallback },
          ])
        : Array.from(
            { length: GENERATION_SIZE },
            (_, index) =>
              strategies[(generation - 1) * GENERATION_SIZE + index] ??
              mutate(best, moves),
          );

    const fresh = uniqBy(tried, candidateKey).filter(
      (candidate) => !seen.has(candidateKey(candidate)),
    );

    for (const candidate of fresh) seen.add(candidateKey(candidate));

    const scores = await Promise.all(
      fresh.map((candidate) => scoreOf(candidate, SEARCH_RUNS, seed)),
    );

    for (const [index, candidate] of fresh.entries()) {
      const score = scores[index];

      if (!score) return null;

      if (score.score > bestScore) {
        best = candidate;
        bestScore = score.score;
      }
    }

    options.onProgress((generation + 1) / (GENERATIONS + 2));
  }

  const confirmSeed = seed + 1;

  const [confirmed, baseline] = await Promise.all([
    scoreOf(best, CONFIRM_RUNS, confirmSeed),
    scoreOf(current, CONFIRM_RUNS, confirmSeed),
  ]);

  if (!confirmed || !baseline) return null;

  options.onProgress(1);

  return {
    mastery: { actions: best.queue.map(actionOf), repeat: true },
    tactics: tacticsOf(
      best.rules.map(({ step, groups }) => ({
        action: actionOf(step),
        groups,
      })),
      best.fallback,
    ),
    winRate: confirmed.winRate,
    currentWinRate: baseline.winRate,
    improves: confirmed.winRate - baseline.winRate >= MEANINGFUL_GAIN,
    isBetter: isClearlyAhead(confirmed, baseline),
    runs: CONFIRM_RUNS,
    variants: seen.size,
    simulations: seen.size * SEARCH_RUNS + 2 * CONFIRM_RUNS,
  };
};
