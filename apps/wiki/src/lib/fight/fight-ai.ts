import type { FightRecorder, FightResult, FightSetup } from "./fight-events";
import { fightSeed } from "./fight-random";
import { fightOnce } from "./fight-simulator";
import { isSituationalCast } from "./fight-tactics";

type TrialBatch = { readonly seed: number; readonly fights: number };

const SCREENING: TrialBatch = { seed: 0x51ed270b, fights: 12 };

const CONFIRMATION: TrialBatch = { seed: 0x2f6b9d43, fights: 24 };

const MIN_TRIAL_GAIN = 0.04;

const NEVER_IDLE: ReadonlySet<number> = new Set();

type IdleCasts = readonly ReadonlySet<number>[];

type Held = {
  readonly idle: IdleCasts;
  readonly value: number;
  readonly confirmed: number | null;
};

const withIdle = (setup: FightSetup, idle: IdleCasts): FightSetup => ({
  ...setup,
  teams: setup.teams.map((team, teamIndex) => {
    const first = setup.teams.slice(0, teamIndex).flat().length;

    return team.map((combatant, index) => ({
      ...combatant,
      tactics: {
        ...combatant.tactics,
        idle: idle[first + index] ?? NEVER_IDLE,
      },
    }));
  }),
});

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

const settledIdle = (setup: FightSetup): IdleCasts => {
  const combatants = setup.teams.flat();
  const teamOf = setup.teams.flatMap((team, index) => team.map(() => index));
  const startingHp = combatants.map(({ hp }) => hp);
  const initial = combatants.map(({ tactics }) => tactics.idle ?? NEVER_IDLE);

  const valueOf = (idle: IdleCasts, team: number, batch: TrialBatch) => {
    const trial = withIdle(setup, idle);

    return (
      Array.from({ length: batch.fights }, (_, run) =>
        trialValue(
          fightOnce(trial, fightSeed(batch.seed, run)),
          team,
          startingHp,
        ),
      ).reduce((total, value) => total + value, 0) / batch.fights
    );
  };

  return combatants.map(({ tactics }, fighter) => {
    const situational =
      tactics.idle || tactics.fallback !== "ai"
        ? []
        : tactics.actives.filter(isSituationalCast);

    const own = initial[fighter] ?? NEVER_IDLE;

    if (situational.length === 0) return own;

    const team = teamOf[fighter] ?? 0;

    return (
      situational.reduce<Held>(
        (held, { id }) => {
          const idle = held.idle.map((ids, index) =>
            index === fighter ? new Set(ids).add(id) : ids,
          );

          const value = valueOf(idle, team, SCREENING);

          if (value - held.value <= MIN_TRIAL_GAIN) return held;

          const confirmed =
            held.confirmed ?? valueOf(held.idle, team, CONFIRMATION);

          const rechecked = valueOf(idle, team, CONFIRMATION);

          return rechecked - confirmed > MIN_TRIAL_GAIN
            ? { idle, value, confirmed: rechecked }
            : { idle: held.idle, value: held.value, confirmed };
        },
        {
          idle: initial,
          value: valueOf(initial, team, SCREENING),
          confirmed: null,
        },
      ).idle[fighter] ?? own
    );
  });
};

const settledSetups = new WeakMap<FightSetup, FightSetup>();

export const settleAi = (setup: FightSetup): FightSetup => {
  const known = settledSetups.get(setup);

  if (known) return known;

  const settled = withIdle(setup, settledIdle(setup));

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
