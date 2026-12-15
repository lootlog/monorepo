import { sumBy } from "es-toolkit";
import { BattleProcessor } from "@lootlog/battle-processor/battle-processor";
import type { Battle, RawBattle } from "@lootlog/battle-ui/lib/battle-types";
import { SIMULATED_CHARACTER_ID, fightBattleLog } from "./fight-battle-log";
import {
  healthLead,
  settleAi,
  simulateFight,
  startingHealth,
} from "./fight-ai";
import { createFightStates } from "./fight-simulator";
import type { Combatant, DamageRange } from "./fight-state";
import type { FightResult } from "./fight-events";
import type { FightSettler } from "./fight-scorer";
import { snapshotFighter } from "./fight-snapshot";
import {
  groupFightTurns,
  type FightTurn,
  type RecordedEvent,
} from "./fight-turns";
import { fightSeed } from "./fight-random";
import {
  type FightSummary,
  type FightTally,
  mergeFightTallies,
  summarizeFights,
  tallyFights,
} from "./fight-summary";
import { toCombatant, type FighterProfile } from "./fighter-profile";

export const SIMULATION_RUN_OPTIONS = [
  100, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000,
] as const;

export const DEFAULT_SIMULATION_RUNS = 1000;

export type FightSample = {
  result: FightResult;
  battle: Battle;
  rawBattle: RawBattle;
  turns: readonly FightTurn[];
  turnOfRow: readonly number[];
};

export const FIGHT_STARTERS = ["random", "mine", "opponent"] as const;

export type FightStarter = (typeof FIGHT_STARTERS)[number];

export const DEFAULT_FIGHT_STARTER: FightStarter = "random";

export type FightSide = Exclude<FightStarter, "random">;

const STARTER_TEAMS = { mine: 0, opponent: 1, random: "random" } as const;

export type Fighters = {
  mine: FighterProfile;
  opponent: FighterProfile;
  names: { mine: string; opponent: string };
  levelAdvantage: boolean;
  starter?: FightStarter;
  opponentBoost?: number;
};

export const RIVAL_SIDE = {
  mine: "opponent",
  opponent: "mine",
} as const satisfies Record<FightSide, FightSide>;

const FACING_STARTERS = { random: "random", ...RIVAL_SIDE } as const;

export const starterFacing = (
  side: FightSide,
  starter: FightStarter,
): FightStarter => (side === "mine" ? starter : FACING_STARTERS[starter]);

export const fightersFacing = (fighters: Fighters, side: FightSide): Fighters =>
  side === "mine"
    ? fighters
    : {
        ...fighters,
        mine: fighters.opponent,
        opponent: fighters.mine,
        names: { mine: fighters.names.opponent, opponent: fighters.names.mine },
        starter: FACING_STARTERS[fighters.starter ?? "mine"],
      };

const scaled = ({ min, max }: DamageRange, factor: number): DamageRange => ({
  min: min * factor,
  max: max * factor,
});

const strengthened = (combatant: Combatant, factor: number): Combatant =>
  factor === 1
    ? combatant
    : {
        ...combatant,
        hp: Math.round(combatant.hp * factor),
        physical: scaled(combatant.physical, factor),
        offhand: scaled(combatant.offhand, factor),
        fire: scaled(combatant.fire, factor),
        frost: scaled(combatant.frost, factor),
        light: scaled(combatant.light, factor),
        poison: {
          ...combatant.poison,
          damage: combatant.poison.damage * factor,
        },
        wound: { ...combatant.wound, damage: combatant.wound.damage * factor },
        offhandPoison: {
          ...combatant.offhandPoison,
          damage: combatant.offhandPoison.damage * factor,
        },
        offhandWound: {
          ...combatant.offhandWound,
          damage: combatant.offhandWound.damage * factor,
        },
      };

const setupOf = ({
  mine,
  opponent,
  names,
  levelAdvantage,
  starter = "mine",
  opponentBoost = 1,
}: Fighters) => ({
  teams: [
    [toCombatant(mine, names.mine)],
    [strengthened(toCombatant(opponent, names.opponent), opponentBoost)],
  ],
  levelAdvantage,
  starter: STARTER_TEAMS[starter],
});

export const learnsAi = ({ mine, opponent }: Fighters) =>
  [mine, opponent].some(
    ({ tactics }) => tactics.fallback === "ai" && !tactics.policy,
  );

export const withSettledAi = (fighters: Fighters): Fighters => {
  const [mine, opponent] = settleAi(setupOf(fighters)).teams.flat();

  return {
    ...fighters,
    mine: {
      ...fighters.mine,
      tactics: { ...fighters.mine.tactics, policy: mine?.tactics.policy },
    },
    opponent: {
      ...fighters.opponent,
      tactics: {
        ...fighters.opponent.tactics,
        policy: opponent?.tactics.policy,
      },
    },
  };
};

const MY_TEAM = 0;

const HP_TIEBREAK_WEIGHT = 0.01;

const MIN_SCORE_SPREAD = 1e-9;

export type FightScore = {
  readonly winRate: number;
  readonly margin: number;
  readonly score: number;
  readonly outcomes: Float32Array;
};

export const scoreLead = (score: FightScore, over: FightScore) => {
  const runs = Math.min(score.outcomes.length, over.outcomes.length);

  let total = 0;
  let squares = 0;

  for (let run = 0; run < runs; run += 1) {
    const gain = (score.outcomes[run] ?? 0) - (over.outcomes[run] ?? 0);

    total += gain;
    squares += gain ** 2;
  }

  const gain = total / runs;
  const spread = squares / runs - gain ** 2;

  return gain / Math.sqrt(Math.max(spread, MIN_SCORE_SPREAD) / runs);
};

export const isClearlyAhead = (score: FightScore, over: FightScore) =>
  scoreLead(score, over) > 1;

export type FightCount = {
  readonly wins: number;
  readonly margin: number;
  readonly outcomes: Float32Array;
};

export const countFights = (
  fighters: Fighters,
  seed: number,
  from: number,
  to: number,
): FightCount => {
  const setup = setupOf(fighters);
  const startingHp = startingHealth(setup);

  const outcomes = new Float32Array(to - from);

  let wins = 0;
  let margin = 0;

  for (let run = from; run < to; run += 1) {
    const result = simulateFight(setup, fightSeed(seed, run));
    const won = result.winner === MY_TEAM ? 1 : 0;

    const lead = healthLead(result, MY_TEAM, startingHp);

    wins += won;
    margin += lead;
    outcomes[run - from] = won + HP_TIEBREAK_WEIGHT * lead;
  }

  return { wins, margin, outcomes };
};

export const fightScore = (
  counts: readonly FightCount[],
  runs: number,
): FightScore => {
  const wins = sumBy(counts, (count) => count.wins);
  const margin = sumBy(counts, (count) => count.margin);

  const outcomes = new Float32Array(runs);

  let filled = 0;

  for (const count of counts) {
    outcomes.set(count.outcomes, filled);
    filled += count.outcomes.length;
  }

  return {
    winRate: wins / runs,
    margin: margin / runs,
    score: (wins + HP_TIEBREAK_WEIGHT * margin) / runs,
    outcomes,
  };
};

export const sampleFight = (fighters: Fighters, seed: number): FightSample => {
  const setup = setupOf(fighters);
  const recorded: RecordedEvent[] = [];

  const result = simulateFight(
    setup,
    seed,
    (event, states, turn) => {
      recorded.push({ event, turn, after: states.map(snapshotFighter) });
    },
    true,
  );

  const events = recorded.map(({ event }) => event);

  const log = fightBattleLog(setup, events, result);
  const analysis = new BattleProcessor("full").processBattle(log.payload);

  return {
    result,
    battle: {
      characterId: SIMULATED_CHARACTER_ID,
      warriors: analysis.warriors,
    },
    rawBattle: {
      characterId: SIMULATED_CHARACTER_ID,
      events: analysis.parsedMoves,
    },
    ...groupFightTurns(
      log.rows,
      recorded,
      createFightStates(setup).map(snapshotFighter),
    ),
  };
};

const FIGHT_CHUNK_RUNS = 250;

export const fightChunks = (runs: number) =>
  Array.from({ length: Math.ceil(runs / FIGHT_CHUNK_RUNS) }, (_, chunk) => ({
    from: chunk * FIGHT_CHUNK_RUNS,
    to: Math.min(runs, (chunk + 1) * FIGHT_CHUNK_RUNS),
  }));

export const tallyFightRange = (
  fighters: Fighters,
  seed: number,
  from: number,
  to: number,
): FightTally => tallyFights(setupOf(fighters), seed, from, to);

export type FightRangeTallier = (
  fighters: Fighters,
  range: { readonly from: number; readonly to: number },
) => Promise<FightTally | null>;

export const runFight = async (
  unsettled: Fighters,
  options: {
    readonly runs: number;
    readonly signal: AbortSignal;
    readonly settle: FightSettler;
    readonly tally: FightRangeTallier;
    readonly onProgress: (share: number) => void;
  },
): Promise<{ fighters: Fighters; summary: FightSummary } | null> => {
  const fighters = await options.settle(unsettled);

  if (!fighters || options.signal.aborted) return null;

  let done = 0;

  const tallies = await Promise.all(
    fightChunks(options.runs).map(async (range) => {
      const tally = await options.tally(fighters, range);

      done += range.to - range.from;
      options.onProgress(done / options.runs);

      return tally;
    }),
  );

  const counted = tallies.filter((tally) => tally !== null);

  if (options.signal.aborted || counted.length !== tallies.length) return null;

  const setup = setupOf(fighters);

  return {
    fighters,
    summary: summarizeFights(setup, mergeFightTallies(setup, counted)),
  };
};
