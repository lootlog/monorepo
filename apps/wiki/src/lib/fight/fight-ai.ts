import type { FightRecorder, FightResult, FightSetup } from "./fight-events";
import { fightSeed } from "./fight-random";
import type { Combatant } from "./fight-state";
import { fightOnce } from "./fight-simulator";
import type { ActiveSkill, AiPolicy } from "./fight-skills";
import {
  DEFAULT_AI_POLICY,
  fullComboOf,
  healsItself,
  isSituationalCast,
  isStrikeSkill,
  restoresItself,
} from "./fight-tactics";

type TrialBatch = { readonly seed: number; readonly fights: number };

const SCREENING: TrialBatch = { seed: 0x51ed270b, fights: 12 };

const CONFIRMATION: TrialBatch = { seed: 0x2f6b9d43, fights: 48 };

const MIN_TRIAL_GAIN = 0.04;

const CONFIDENCE = 2;

const STRIKE_WEIGHTS = [2, 5];

const HEAL_THRESHOLDS = [30, 70];

const RESTORE_THRESHOLDS = [10, 60];

const EARLY_FINISHES = [1, 2];

type Policies = readonly AiPolicy[];

type Change = (policy: AiPolicy) => AiPolicy;

const RESPONSE_ROUNDS = 2;

type Tried = { readonly policies: Policies; readonly gain: number };

type Held = {
  readonly policies: Policies;
  readonly screened: readonly number[];
  readonly confirmed: readonly number[] | null;
};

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

const isClearGain = (
  values: readonly number[],
  baseline: readonly number[],
) => {
  const gains = values.map((value, fight) => value - (baseline[fight] ?? 0));
  const gain = meanOf(gains);

  const error = Math.sqrt(
    meanOf(gains.map((each) => (each - gain) ** 2)) / gains.length,
  );

  return gain > Math.max(MIN_TRIAL_GAIN, CONFIDENCE * error);
};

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
  const startingHp = combatants.map(({ hp }) => hp);

  const initial = combatants.map(
    ({ tactics }) => tactics.policy ?? DEFAULT_AI_POLICY,
  );

  const valuesOf = (policies: Policies, team: number, batch: TrialBatch) => {
    const trial = withPolicies(setup, policies);

    return Array.from({ length: batch.fights }, (_, run) =>
      trialValue(
        fightOnce(trial, fightSeed(batch.seed, run)),
        team,
        startingHp,
      ),
    );
  };

  const responseOf =
    (current: Policies) =>
    ({ tactics }: Combatant, fighter: number): AiPolicy => {
      const own = current[fighter] ?? DEFAULT_AI_POLICY;
      const team = teamOf[fighter] ?? 0;

      if (tactics.policy || tactics.fallback !== "ai") return own;

      const tried = (held: Held, options: readonly Change[]): Held => {
        const best = options.reduce<Tried | null>((leading, change) => {
          const policies = held.policies.map((policy, index) =>
            index === fighter ? change(policy) : policy,
          );

          const gain = gainOver(
            valuesOf(policies, team, SCREENING),
            held.screened,
          );

          return gain > (leading?.gain ?? 0) ? { policies, gain } : leading;
        }, null);

        if (!best) return held;

        const confirmed =
          held.confirmed ?? valuesOf(held.policies, team, CONFIRMATION);

        const rechecked = valuesOf(best.policies, team, CONFIRMATION);

        return isClearGain(rechecked, confirmed)
          ? {
              policies: best.policies,
              screened: valuesOf(best.policies, team, SCREENING),
              confirmed: rechecked,
            }
          : { policies: held.policies, screened: held.screened, confirmed };
      };

      return (
        changesOf(tactics.actives).reduce(tried, {
          policies: current,
          screened: valuesOf(current, team, SCREENING),
          confirmed: null,
        }).policies[fighter] ?? own
      );
    };

  return Array.from({ length: RESPONSE_ROUNDS }).reduce<Policies>(
    (current) => combatants.map(responseOf(current)),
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
