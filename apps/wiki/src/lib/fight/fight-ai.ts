import type { FightRecorder, FightResult, FightSetup } from "./fight-events";
import { fightSeed } from "./fight-random";
import { fightOnce } from "./fight-simulator";
import { isSituationalCast } from "./fight-tactics";

const TRIAL_FIGHTS = 12;

const TRIAL_SEED = 0x51ed270b;

const MIN_IDLE_GAIN = 0.02;

const NEVER_IDLE: ReadonlySet<number> = new Set();

const withIdle = (
  setup: FightSetup,
  idle: readonly ReadonlySet<number>[],
): FightSetup => ({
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

const settledIdle = (setup: FightSetup): readonly ReadonlySet<number>[] => {
  const combatants = setup.teams.flat();
  const teamOf = setup.teams.flatMap((team, index) => team.map(() => index));
  const startingHp = combatants.map(({ hp }) => hp);

  const leadWith = (idle: readonly ReadonlySet<number>[], team: number) => {
    const trial = withIdle(setup, idle);

    return (
      Array.from({ length: TRIAL_FIGHTS }, (_, run) =>
        healthLead(
          fightOnce(trial, fightSeed(TRIAL_SEED, run)),
          team,
          startingHp,
        ),
      ).reduce((total, lead) => total + lead, 0) / TRIAL_FIGHTS
    );
  };

  return combatants.reduce<readonly ReadonlySet<number>[]>(
    (settled, { tactics }, fighter) => {
      const situational =
        tactics.idle || tactics.fallback !== "ai"
          ? []
          : tactics.actives.filter(isSituationalCast);

      if (situational.length === 0) return settled;

      const team = teamOf[fighter] ?? 0;

      return situational.reduce(
        (best, { id }) => {
          const idle = best.idle.map((ids, index) =>
            index === fighter ? new Set(ids).add(id) : ids,
          );

          const lead = leadWith(idle, team);

          return lead - best.lead > MIN_IDLE_GAIN ? { idle, lead } : best;
        },
        { idle: settled, lead: leadWith(settled, team) },
      ).idle;
    },
    combatants.map(({ tactics }) => tactics.idle ?? NEVER_IDLE),
  );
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
