import { sumBy } from "es-toolkit";
import { BattleProcessor } from "@lootlog/battle-processor/battle-processor";
import type { Battle, RawBattle } from "@lootlog/battle-ui/lib/battle-types";
import { SIMULATED_CHARACTER_ID, fightBattleLog } from "./fight-battle-log";
import { createFightStates, simulateFight } from "./fight-simulator";
import type { FightResult } from "./fight-events";
import { snapshotFighter } from "./fight-snapshot";
import {
  groupFightTurns,
  type FightTurn,
  type RecordedEvent,
} from "./fight-turns";
import { fightSeed, seededRandom } from "./fight-random";
import { createFightTally, type FightSummary } from "./fight-summary";
import { toCombatant, type FighterProfile } from "./fighter-profile";

export const SIMULATION_RUN_OPTIONS = [
  100, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000,
] as const;

export const DEFAULT_SIMULATION_RUNS = 1000;

const SLICE_MS = 12;

export type FightSample = {
  result: FightResult;
  battle: Battle;
  rawBattle: RawBattle;
  turns: readonly FightTurn[];
  turnOfRow: readonly number[];
};

export type Fighters = {
  mine: FighterProfile;
  opponent: FighterProfile;
  names: { mine: string; opponent: string };
  levelAdvantage: boolean;
};

const setupOf = ({ mine, opponent, names, levelAdvantage }: Fighters) => ({
  teams: [
    [toCombatant(mine, names.mine)],
    [toCombatant(opponent, names.opponent)],
  ],
  levelAdvantage,
});

const nextTask = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

const MY_TEAM = 0;

const HP_TIEBREAK_WEIGHT = 0.01;

const MIN_SCORE_SPREAD = 1e-9;

export type FightScore = {
  readonly winRate: number;
  readonly margin: number;
  readonly score: number;
  readonly error: number;
};

export const scoreLead = (score: FightScore, over: FightScore) =>
  (score.score - over.score) / Math.hypot(score.error, over.error);

export const isClearlyAhead = (score: FightScore, over: FightScore) =>
  scoreLead(score, over) > 1;

export type FightCount = {
  readonly wins: number;
  readonly margin: number;
  readonly squares: number;
};

export const countFights = (
  fighters: Fighters,
  seed: number,
  from: number,
  to: number,
): FightCount => {
  const setup = setupOf(fighters);
  const startingHp = setup.teams.flat().map((combatant) => combatant.hp);

  let wins = 0;
  let margin = 0;
  let squares = 0;

  for (let run = from; run < to; run += 1) {
    const result = simulateFight(setup, seededRandom(fightSeed(seed, run)));
    const won = result.winner === MY_TEAM ? 1 : 0;

    const lead = result.fighters.reduce(
      (total, fighter, index) =>
        total +
        (fighter.team === MY_TEAM ? 1 : -1) *
          (fighter.hpLeft / (startingHp[index] ?? 1)),
      0,
    );

    wins += won;
    margin += lead;
    squares += (won + HP_TIEBREAK_WEIGHT * lead) ** 2;
  }

  return { wins, margin, squares };
};

export const fightScore = (
  counts: readonly FightCount[],
  runs: number,
): FightScore => {
  const wins = sumBy(counts, (count) => count.wins);
  const margin = sumBy(counts, (count) => count.margin);

  const score = (wins + HP_TIEBREAK_WEIGHT * margin) / runs;
  const spread = sumBy(counts, (count) => count.squares) / runs - score ** 2;

  return {
    winRate: wins / runs,
    margin: margin / runs,
    score,
    error: Math.sqrt(Math.max(spread, MIN_SCORE_SPREAD) / runs),
  };
};

export const sampleFight = (fighters: Fighters, seed: number): FightSample => {
  const setup = setupOf(fighters);
  const recorded: RecordedEvent[] = [];

  const result = simulateFight(
    setup,
    seededRandom(seed),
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

export const runFight = async (
  fighters: Fighters,
  options: {
    readonly runs: number;
    readonly seed: number;
    readonly signal: AbortSignal;
    readonly onProgress: (share: number) => void;
  },
): Promise<FightSummary | null> => {
  const setup = setupOf(fighters);
  const tally = createFightTally(setup, options.seed);
  let done = 0;

  while (done < options.runs) {
    const sliceEnd = performance.now() + SLICE_MS;

    do {
      tally.simulateNext();
      done += 1;
    } while (done < options.runs && performance.now() < sliceEnd);

    options.onProgress(done / options.runs);
    await nextTask();

    if (options.signal.aborted) return null;
  }

  return tally.summary();
};
