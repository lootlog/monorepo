import { isEqual } from "es-toolkit";
import type { FightRecorder, FightResult, FightSetup } from "./fight-events";
import { fightSeed } from "./fight-random";
import { fightOnce } from "./fight-simulator";
import { withAllyHealth } from "./fight-state";
import type { ActiveSkill, AiPolicy } from "./fight-skills";
import {
  DEFAULT_AI_POLICY,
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

type Held = {
  readonly policies: Policies;
  readonly screened: readonly number[];
  readonly confirmed: readonly number[];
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

const meanOf = (values: readonly number[]) =>
  values.reduce((total, value) => total + value, 0) /
  Math.max(1, values.length);

const gainOver = (values: readonly number[], baseline: readonly number[]) =>
  meanOf(values.map((value, fight) => value - (baseline[fight] ?? 0)));

type Verdict = "kept" | "dropped" | "unclear";

const verdictOn = (
  values: readonly number[],
  baseline: readonly number[],
): Verdict => {
  const gains = values.map((value, fight) => value - (baseline[fight] ?? 0));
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
) =>
  healthLead(result, team, startingHp) +
  (result.winner === null ? 0 : result.winner === team ? 1 : -1);

const settledPolicies = (setup: FightSetup): Policies => {
  const combatants = setup.teams.flat();
  const teamOf = setup.teams.flatMap((team, index) => team.map(() => index));
  const startingHp = startingHealth(setup);

  const initial = combatants.map(({ tactics }) => startingPolicyOf(tactics));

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

      return Array.from({ length: batch.fights }, (_, run) =>
        trialValue(
          fightOnce(trial, fightSeed(batch.seed, played + run)),
          teamOf[seat] ?? 0,
          startingHp,
        ),
      );
    });

  const confirmedOver = (
    held: Held,
    seats: readonly number[],
    change: Change,
    rechecked: readonly number[] = [],
  ): Held => {
    const played = rechecked.length / seats.length;

    const longer = [
      ...rechecked,
      ...valuesOf(held.policies, seats, change, CONFIRMATION, played),
    ];

    const confirmed =
      held.confirmed.length >= longer.length
        ? held.confirmed
        : [
            ...held.confirmed,
            ...valuesOf(held.policies, seats, null, CONFIRMATION, played),
          ];

    const verdict = verdictOn(longer, confirmed);

    if (verdict === "kept") {
      const policies = changedAt(held.policies, seats, change);

      return {
        policies,
        screened: valuesOf(policies, seats, null, SCREENING),
        confirmed: [],
      };
    }

    return verdict === "dropped" ||
      longer.length >= CONFIRMATION_BATCHES * CONFIRMATION.fights * seats.length
      ? { ...held, confirmed }
      : confirmedOver({ ...held, confirmed }, seats, change, longer);
  };

  const learned = (current: Policies, seats: readonly number[]): Policies => {
    const tried = (held: Held, options: readonly Change[]): Held => {
      const best = options.reduce<Tried | null>((leading, change) => {
        const gain = gainOver(
          valuesOf(held.policies, seats, change, SCREENING),
          held.screened,
        );

        return gain > (leading?.gain ?? 0) ? { change, gain } : leading;
      }, null);

      return best ? confirmedOver(held, seats, best.change) : held;
    };

    return changesOf(combatants[seats[0] ?? 0]?.tactics.actives ?? []).reduce(
      tried,
      {
        policies: current,
        screened: valuesOf(current, seats, null, SCREENING),
        confirmed: [],
      },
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

  return Array.from({ length: RESPONSE_ROUNDS }).reduce<Policies>(
    (current) =>
      twins
        ? learned(current, learners)
        : current.map(
            (policy, fighter) =>
              (learners.includes(fighter)
                ? learned(current, [fighter])[fighter]
                : policy) ?? policy,
          ),
    initial,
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
