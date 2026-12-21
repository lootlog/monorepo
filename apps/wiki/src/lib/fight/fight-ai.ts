import { isEqual } from "es-toolkit";
import type { FightRecorder, FightResult, FightSetup } from "./fight-events";
import { practiceDuel } from "./fight-practice";
import { fightSeed } from "./fight-random";
import { fightOnce } from "./fight-simulator";
import { withAllyHealth } from "./fight-state";
import {
  isComboFinisher,
  type ActiveSkill,
  type AiPolicy,
} from "./fight-skills";
import {
  DEFAULT_AI_POLICY,
  canOpenWith,
  canRescue,
  openingAttacks,
  PLAN_THRESHOLDS,
  fullComboOf,
  healsItself,
  startingPolicyOf,
  isSituationalCast,
  isStrikeSkill,
  restoresItself,
} from "./fight-tactics";

type TrialBatch = { readonly seed: number; readonly fights: number };

const SCREENING: TrialBatch = { seed: 0x51ed270b, fights: 12 };

const CONFIRMATION: TrialBatch = { seed: 0x2f6b9d43, fights: 48 };

const OPENING_SCREENING: TrialBatch = { seed: 0x4fe42927, fights: 8 };

const OPENING_CONFIRMATION: TrialBatch = { seed: 0x17a5ef31, fights: 48 };

const OPENING_WIDTH = 5;

const REACTION_SCREENING: TrialBatch = { seed: 0x983265ad, fights: 12 };

const REACTION_CONFIRMATION: TrialBatch = { seed: 0x75af159c, fights: 48 };

const STAGES = {
  fast: { screening: SCREENING, confirmation: CONFIRMATION },
  opening: { screening: OPENING_SCREENING, confirmation: OPENING_CONFIRMATION },
  reaction: {
    screening: REACTION_SCREENING,
    confirmation: REACTION_CONFIRMATION,
  },
};

type Stage = keyof typeof STAGES;

const CONFIRMATION_BATCHES = 4;

const MIN_TRIAL_GAIN = 0.04;

const CONFIDENCE = 2;

const STRIKE_WEIGHTS = [2, 5];

const HEAL_THRESHOLDS = [30, 70];

const RESTORE_THRESHOLDS = [10, 60];

const EARLY_FINISHES = [1, 2];

type Policies = readonly AiPolicy[];

type Change = (policy: AiPolicy) => AiPolicy;

const RESPONSE_ROUNDS = 2;

type Tried = { readonly change: Change; readonly gain: number };

type Trial = { win: number; loss: number; value: number };

type Held = {
  readonly policies: Policies;
  readonly screened: readonly Trial[];
  readonly confirmed: readonly Trial[];
};

const changedAt = (
  policies: Policies,
  seats: readonly number[],
  change: Change,
): Policies =>
  policies.map((policy, index) =>
    seats.includes(index) ? change(policy) : policy,
  );

const withPolicies = (setup: FightSetup, policies: Policies): FightSetup => ({
  ...setup,
  teams: setup.teams.map((team, teamIndex) => {
    const first = setup.teams.slice(0, teamIndex).flat().length;

    return team.map((combatant, index) => ({
      ...combatant,
      tactics: {
        ...combatant.tactics,
        policy: policies[first + index] ?? DEFAULT_AI_POLICY,
      },
    }));
  }),
});

const alternatePractice = (
  setup: FightSetup,
  rivalPolicy = DEFAULT_AI_POLICY,
): FightSetup => {
  if (setup.practiceTeam === undefined) return setup;

  return {
    ...setup,
    teams: setup.teams.map((team, index) =>
      index !== setup.practiceTeam
        ? team
        : team.map((rival) => ({
            ...rival,
            tactics: {
              ...rival.tactics,
              rules: [],
              fallback: "ai",
              policy: rivalPolicy,
            },
          })),
    ),
  };
};

const idling =
  (skillId: number): Change =>
  (settings) => ({ ...settings, idle: new Set(settings.idle).add(skillId) });

const preferring =
  (skillId: number, weight: number): Change =>
  (settings) => ({
    ...settings,
    weights: new Map(settings.weights).set(skillId, weight),
  });

const finishingAt =
  (skillId: number, comboPoints: number): Change =>
  (settings) => ({
    ...settings,
    finishAt: new Map(settings.finishAt).set(skillId, comboPoints),
  });

const earlyFinishesOf = (skill: ActiveSkill): Change[][] => {
  const full = fullComboOf(skill) ?? 0;

  const options = EARLY_FINISHES.flatMap((comboPoints) =>
    comboPoints < full ? [finishingAt(skill.id, comboPoints)] : [],
  );

  return options.length > 0 ? [options] : [];
};

const changesOf = (actives: readonly ActiveSkill[]): Change[][] => [
  ...actives.flatMap((skill): Change[][] => [
    ...(isSituationalCast(skill) ? [[idling(skill.id)]] : []),
    ...(isStrikeSkill(skill)
      ? [STRIKE_WEIGHTS.map((weight) => preferring(skill.id, weight))]
      : []),
    ...earlyFinishesOf(skill),
  ]),
  ...(actives.some(healsItself)
    ? [
        HEAL_THRESHOLDS.map((healBelow): Change => (settings) => ({
          ...settings,
          healBelow,
        })),
      ]
    : []),
  ...(actives.some(restoresItself)
    ? [
        RESTORE_THRESHOLDS.map((restoreBelow): Change => (settings) => ({
          ...settings,
          restoreBelow,
        })),
      ]
    : []),
];

const attackPairs = (attacks: readonly ActiveSkill[]) =>
  attacks.flatMap(({ id: early }) =>
    attacks.map(({ id: late }) => ({ early, late })),
  );

const wholePlans = (
  initial: AiPolicy,
  actives: readonly ActiveSkill[],
): AiPolicy[] => {
  const enabled = actives.filter((skill) => !initial.idle.has(skill.id));
  const attacks = openingAttacks(enabled).slice(0, OPENING_WIDTH);
  const base = { ...initial, ...PLAN_THRESHOLDS };

  return [
    ...attackPairs(attacks).map((pressure) => ({
      ...base,
      opener: pressure.early,
      pressure,
    })),
    ...enabled.flatMap((skill) =>
      canRescue(skill)
        ? [{ ...base, reserve: skill.id, rescue: skill.id }]
        : [],
    ),
  ];
};

const reactionChanges = (actives: readonly ActiveSkill[]): Change[][] => {
  const reserve: Change[] = [];
  const rescue: Change[] = [];

  for (const skill of actives) {
    const heals = healsItself(skill);
    const protects = skill.effects.has("immunity_to_dmg");

    if (
      skill.cost > 0 &&
      (heals || protects || isComboFinisher(skill) || isStrikeSkill(skill))
    ) {
      reserve.push((policy) =>
        policy.idle.has(skill.id) ? policy : { ...policy, reserve: skill.id },
      );
    }

    if (canRescue(skill)) {
      rescue.push((policy) => {
        const idle = new Set(policy.idle);

        idle.delete(skill.id);

        return { ...policy, idle, rescue: skill.id };
      });
    }
  }

  const attacks = openingAttacks(actives);

  const pressure = attackPairs(attacks).map(
    ({ early, late }): Change =>
      (policy) => {
        const idle = new Set(policy.idle);

        idle.delete(early);
        idle.delete(late);

        return { ...policy, idle, pressure: { early, late } };
      },
  );

  return [
    pressure,
    reserve,
    rescue,
    [15, 35].map((pressBelow): Change => (policy) => ({
      ...policy,
      pressBelow,
    })),
  ];
};

const meanOf = (values: readonly number[]) =>
  values.reduce((total, value) => total + value, 0) /
  Math.max(1, values.length);

const CLOSE_WIN_RATE = 0.02;

const trialGains = (
  values: readonly Trial[],
  baseline: readonly Trial[],
  deep: boolean,
  screening = false,
) => {
  const difference = (key: keyof Trial) =>
    values.map((value, fight) => value[key] - (baseline[fight]?.[key] ?? 0));

  if (!deep) return difference("value");

  const wins = difference("win");

  if (Math.abs(meanOf(wins)) > CLOSE_WIN_RATE) return wins;

  const weight = screening ? CLOSE_WIN_RATE : 1;

  return difference("loss").map((loss) => -loss * weight);
};

type Verdict = "kept" | "dropped" | "unclear";

const verdictOn = (gains: readonly number[]): Verdict => {
  const gain = meanOf(gains);

  const error = Math.sqrt(
    meanOf(gains.map((each) => (each - gain) ** 2)) / gains.length,
  );

  if (gain <= MIN_TRIAL_GAIN) return "dropped";

  return gain > CONFIDENCE * error ? "kept" : "unclear";
};

export const startingHealth = ({ teams }: FightSetup) =>
  withAllyHealth(teams)
    .flat()
    .map(({ hp }) => hp);

export const healthLead = (
  { fighters }: FightResult,
  team: number,
  startingHp: readonly number[],
) =>
  fighters.reduce(
    (total, fighter, index) =>
      total +
      (fighter.team === team ? 1 : -1) *
        (fighter.hpLeft / (startingHp[index] ?? 1)),
    0,
  );

const trialValue = (
  result: FightResult,
  team: number,
  startingHp: readonly number[],
): Trial => {
  const win = Number(result.winner === team);
  const loss = Number(result.winner !== null && result.winner !== team);

  return {
    win,
    loss,
    value: healthLead(result, team, startingHp) + win - loss,
  };
};

const PLAN_SCREENING = { seed: 9023783, fights: 24 };

const PLAN_CONFIRMATION = { seed: 9138254, fights: 192 };

const finalCheck = { seed: 0x79ae4823, fights: 96 };

const reactivationCheck = { seed: 0x833ddb42, fights: 96 };

const selectPlan = (
  incumbent: AiPolicy,
  plans: readonly AiPolicy[],
  play: (policy: AiPolicy, batch: TrialBatch) => readonly Trial[],
) => {
  const leaders = plans
    .map((policy) => {
      const results = play(policy, PLAN_SCREENING);

      return {
        policy,
        wins: meanOf(results.map((row) => row.win)),
        losses: meanOf(results.map((row) => row.loss)),
        value: meanOf(results.map((row) => row.value)),
      };
    })
    .sort((a, b) => b.wins - a.wins || a.losses - b.losses || b.value - a.value)
    .slice(0, 2);

  const reference = play(incumbent, PLAN_CONFIRMATION);
  let winner = incumbent;
  let bestGain = 0;

  for (const { policy } of leaders) {
    const gains = trialGains(play(policy, PLAN_CONFIRMATION), reference, true);

    const improvement = meanOf(gains);

    if (improvement > bestGain && verdictOn(gains) === "kept") {
      bestGain = improvement;
      winner = policy;
    }
  }

  return winner;
};

const settledPolicies = (setup: FightSetup): Policies => {
  const combatants = setup.teams.flat();
  const teamOf = setup.teams.flatMap((team, index) => team.map(() => index));
  const startingHp = startingHealth(setup);

  const initial = combatants.map(({ tactics }) => startingPolicyOf(tactics));

  let sparringPolicy = DEFAULT_AI_POLICY;

  const valuesOf = (
    policies: Policies,
    seats: readonly number[],
    change: Change | null,
    batch: TrialBatch,
    played = 0,
  ) =>
    seats.flatMap((seat) => {
      const trial = withPolicies(
        setup,
        change ? changedAt(policies, [seat], change) : policies,
      );

      const alternate = alternatePractice(trial, sparringPolicy);

      return Array.from({ length: batch.fights }, (_, run) =>
        trialValue(
          fightOnce(
            run % 2 === 0 ? trial : alternate,
            fightSeed(batch.seed, played + run),
          ),
          teamOf[seat] ?? 0,
          startingHp,
        ),
      );
    });

  const confirmedOver = (
    held: Held,
    seats: readonly number[],
    change: Change,
    stage: Stage,
    rechecked: readonly Trial[] = [],
  ): Held => {
    const { screening, confirmation } = STAGES[stage];
    const played = rechecked.length / seats.length;

    const longer = [
      ...rechecked,
      ...valuesOf(held.policies, seats, change, confirmation, played),
    ];

    const confirmed =
      held.confirmed.length >= longer.length
        ? held.confirmed
        : [
            ...held.confirmed,
            ...valuesOf(held.policies, seats, null, confirmation, played),
          ];

    const verdict = verdictOn(trialGains(longer, confirmed, stage !== "fast"));

    if (verdict === "kept") {
      const policies = changedAt(held.policies, seats, change);

      return {
        policies,
        screened:
          stage === "opening" ? [] : valuesOf(policies, seats, null, screening),
        confirmed: [],
      };
    }

    return verdict === "dropped" ||
      longer.length >= CONFIRMATION_BATCHES * confirmation.fights * seats.length
      ? { ...held, confirmed }
      : confirmedOver({ ...held, confirmed }, seats, change, stage, longer);
  };

  const learned = (
    current: Policies,
    seats: readonly number[],
    stage: Stage,
  ): Policies => {
    const seat = seats[0] ?? 0;

    const { screening } = STAGES[stage];

    const screen = (held: Held, change: Change): Tried => {
      const policy = held.policies[seat];

      const gain =
        policy && isEqual(change(policy), policy)
          ? 0
          : meanOf(
              trialGains(
                valuesOf(held.policies, seats, change, screening),
                held.screened,
                stage !== "fast",
                true,
              ),
            );

      return { change, gain };
    };

    const tried = (
      held: Held,
      options: readonly Change[],
      single: Tried | null = null,
    ): Held => {
      const best = options.reduce<Tried | null>((leading, change) => {
        const candidate = screen(held, change);

        return candidate.gain > (leading?.gain ?? 0) ? candidate : leading;
      }, single);

      return best ? confirmedOver(held, seats, best.change, stage) : held;
    };

    const idle = (stage === "reaction" ? initial : current)[seat]?.idle;

    const enabled =
      combatants[seat]?.tactics.actives.filter(
        (skill) =>
          !idle?.has(skill.id) && (stage !== "opening" || canOpenWith(skill)),
      ) ?? [];

    if (!enabled.length) return current;

    const held: Held = {
      policies: current,
      screened: valuesOf(current, seats, null, screening),
      confirmed: [],
    };

    if (stage === "reaction") {
      return reactionChanges(enabled).reduce(
        (state, options) => tried(state, options),
        held,
      ).policies;
    }

    if (stage === "opening") {
      const opening =
        (skill: ActiveSkill, next?: ActiveSkill): Change =>
        (policy) => ({
          ...policy,
          opener: skill.id,
          ...(next && { followUp: next.id }),
        });

      const singles = enabled
        .map((skill) => ({
          skill,
          ...screen(held, opening(skill)),
        }))
        .sort((left, right) => right.gain - left.gain);

      const shortlist = singles.slice(0, OPENING_WIDTH);

      const pairs = shortlist.flatMap(({ skill }) =>
        shortlist.flatMap(({ skill: next }) =>
          skill === next && skill.cooldown > 0 ? [] : [opening(skill, next)],
        ),
      );

      const best = singles[0];

      return tried(held, pairs, best && best.gain > 0 ? best : null).policies;
    }

    const openings = enabled.flatMap((skill): Change[] =>
      skill.attacks &&
      canOpenWith(skill) &&
      skill.effects.has("active_acdmg_per") &&
      combatants.some(
        (other, index) => teamOf[index] !== teamOf[seat] && other.armor > 0,
      )
        ? [(policy) => ({ ...policy, opener: skill.id })]
        : [],
    );

    return [openings, ...changesOf(enabled)].reduce(
      (state, options) => tried(state, options),
      held,
    ).policies;
  };

  const learners = combatants.flatMap(({ tactics }, fighter) =>
    tactics.policy || tactics.fallback !== "ai" ? [] : [fighter],
  );

  const [first, second] = combatants;

  const twins =
    learners.length === 2 &&
    combatants.length === 2 &&
    first !== undefined &&
    second !== undefined &&
    isEqual({ ...first, name: "" }, { ...second, name: "" });

  const respond = (current: Policies, seats: readonly number[], stage: Stage) =>
    twins
      ? learned(current, seats, stage)
      : current.map((policy, fighter) =>
          seats.includes(fighter)
            ? (learned(current, [fighter], stage)[fighter] ?? policy)
            : policy,
        );

  let trained: Policies = initial;

  for (let round = 0; round < RESPONSE_ROUNDS; round += 1) {
    const next = respond(trained, learners, "fast");

    if (next.every((policy, index) => policy === trained[index])) break;

    trained = next;
  }

  const deepLearners = learners.filter(
    (seat) => combatants[seat]?.tactics.aiDepth === "deep",
  );

  if (!deepLearners.length) return trained;

  if (setup.practiceTeam !== undefined && combatants.length === 2) {
    const practice = setup.practiceTeam;
    const sparring = alternatePractice(withPolicies(setup, trained));

    const opponent = settledPolicies({
      ...sparring,
      practiceTeam: undefined,
      teams: sparring.teams.map((team, index) =>
        index === practice
          ? team.map((rival) => ({
              ...rival,
              tactics: { ...rival.tactics, policy: undefined, aiDepth: "fast" },
            }))
          : team,
      ),
    });

    sparringPolicy = opponent[practice] ?? DEFAULT_AI_POLICY;
  }

  const opened = respond(trained, deepLearners, "opening");
  const reactive = respond(opened, deepLearners, "reaction");

  const fast = settledPolicies({
    ...setup,
    teams: setup.teams.map((team) =>
      team.map((actor) =>
        actor.tactics.aiDepth === "deep" && !actor.tactics.policy
          ? { ...actor, tactics: { ...actor.tactics, aiDepth: "fast" } }
          : actor,
      ),
    ),
  });

  const select = (seats: readonly number[]) => {
    const seat = seats[0] ?? 0;
    const candidate = reactive[seat];
    const fallback = fast[seat];

    if (!candidate || !fallback) return candidate;

    const baseline = { ...fallback, fastStrikes: true };
    const trial = valuesOf(reactive, seats, null, finalCheck);
    const control = valuesOf(reactive, seats, () => baseline, finalCheck);
    const gains = trialGains(trial, control, true);

    const reactivatesSkills =
      setup.practiceTeam !== undefined &&
      [...fallback.idle].some((id) => !candidate.idle.has(id));

    const preferCandidate = () => {
      if (meanOf(gains) < 0) return false;

      if (!reactivatesSkills || verdictOn(gains) === "kept") return true;

      const extra = valuesOf(reactive, seats, null, reactivationCheck);

      const comparison = valuesOf(
        reactive,
        seats,
        () => baseline,
        reactivationCheck,
      );

      return (
        meanOf(
          trialGains([...trial, ...extra], [...control, ...comparison], true),
        ) >= 0
      );
    };

    const incumbent = preferCandidate() ? candidate : baseline;
    const start = initial[seat];
    const actor = combatants[seat];

    if (!start || !actor || combatants.length !== 2) return incumbent;

    const plans = wholePlans(start, actor.tactics.actives);

    const estimate =
      setup.practiceTeam === undefined
        ? undefined
        : setup.teams[setup.practiceTeam]?.[0];

    const play = (policy: AiPolicy, batch: TrialBatch) =>
      valuesOf(
        reactive,
        seats,
        () => (estimate ? { ...policy, estimate } : policy),
        batch,
      );

    const plan = plans.length ? selectPlan(incumbent, plans, play) : incumbent;

    return practiceDuel(
      withPolicies(setup, reactive),
      seat,
      start,
      plan,
      sparringPolicy,
    );
  };

  if (twins) {
    const winner = select(deepLearners);

    return winner ? changedAt(reactive, deepLearners, () => winner) : reactive;
  }

  return reactive.map((policy, seat) =>
    deepLearners.includes(seat) ? (select([seat]) ?? policy) : policy,
  );
};

const settledSetups = new WeakMap<FightSetup, FightSetup>();

export const settleAi = (setup: FightSetup): FightSetup => {
  const known = settledSetups.get(setup);

  if (known) return known;

  const settled = withPolicies(setup, settledPolicies(setup));

  settledSetups.set(setup, settled);
  settledSetups.set(settled, settled);

  return settled;
};

export const simulateFight = (
  setup: FightSetup,
  seed: number,
  record?: FightRecorder,
  inspect = false,
): FightResult => fightOnce(settleAi(setup), seed, record, inspect);
