import { simulateFight } from "./fight-ai";
import type {
  FightEvent,
  FightRecorder,
  FightResult,
  FightSetup,
} from "./fight-events";
import { fightSeed } from "./fight-random";
import { withAllyHealth } from "./fight-state";

type DamageSource = "strike" | "skill" | "overTime";

type DamageBySource = Readonly<Record<DamageSource, number>>;

export type FighterSummary = {
  readonly name: string;
  readonly team: number;
  readonly maxHp: number;
  readonly survivalRate: number;
  readonly averageHpLeft: number;
  readonly averageHpLeftOnWin: number | null;
  readonly averageMoves: number;
  readonly averageStrikes: number;
  readonly averageCasts: number;
  readonly averageLostTurns: number;
  readonly critRate: number;
  readonly evadedRate: number;
  readonly parriedRate: number;
  readonly blockedRate: number;
  readonly pierceRate: number;
  readonly counteredRate: number;
  readonly stunRate: number;
  readonly averageTaken: DamageBySource;
  readonly averageHealed: number;
  readonly skillUsesPerMove: ReadonlyMap<string, number>;
  readonly averageRuleUses: ReadonlyMap<number, number>;
};

export type FightLengthBucket = {
  readonly from: number;
  readonly to: number;
  readonly wins: readonly number[];
  readonly draws: number;
};

export type FightRecord = {
  readonly seed: number;
  readonly winner: number | null;
  readonly moves: number;
  readonly hpLeft: readonly number[];
};

export type HpBand = {
  readonly low: number;
  readonly median: number;
  readonly high: number;
};

export type FightSummary = {
  readonly runs: number;
  readonly fights: readonly FightRecord[];
  readonly winRate: readonly number[];
  readonly drawRate: number;
  readonly averageMoves: number;
  readonly moves: {
    readonly shortest: number;
    readonly p10: number;
    readonly median: number;
    readonly p90: number;
    readonly longest: number;
  };
  readonly lengths: readonly FightLengthBucket[];
  readonly hpAfterMove: readonly (readonly HpBand[])[];
  readonly fighters: readonly FighterSummary[];
};

const MAX_LENGTH_BUCKETS = 20;

export const CONFIDENCE_Z = 1.96;

export const wilsonInterval = (share: number, runs: number) => {
  const z = CONFIDENCE_Z;
  const denominator = runs + z ** 2;
  const center = (runs * share + z ** 2 / 2) / denominator;

  const radius =
    (z * Math.sqrt(runs * share * (1 - share) + z ** 2 / 4)) / denominator;

  return {
    low: Math.max(0, center - radius),
    high: Math.min(1, center + radius),
  };
};

const quantile = (sorted: readonly number[], share: number) =>
  sorted[Math.floor(share * (sorted.length - 1))] ?? 0;

const hpBand = (shares: readonly number[]): HpBand => {
  const sorted = [...shares].sort((left, right) => left - right);

  return {
    low: quantile(sorted, 0.1),
    median: quantile(sorted, 0.5),
    high: quantile(sorted, 0.9),
  };
};

const hpBands = (
  outcomes: readonly FightRecord[],
  hpByMove: readonly (readonly (readonly number[])[])[],
  maxHp: readonly number[],
  longest: number,
): HpBand[][] =>
  Array.from({ length: longest }, (_, move) =>
    maxHp.map((max, fighter) =>
      hpBand(
        outcomes.map((outcome, fight) =>
          move < outcome.moves
            ? (hpByMove[fight]?.[move]?.[fighter] ?? 0) / Math.max(1, max)
            : (outcome.hpLeft[fighter] ?? 0),
        ),
      ),
    ),
  );

const lengthBuckets = (
  outcomes: readonly FightRecord[],
  teams: number,
  sortedMoves: readonly number[],
): FightLengthBucket[] => {
  const shortest = sortedMoves[0] ?? 0;
  const longest = sortedMoves.at(-1) ?? 0;

  const width = Math.max(
    1,
    Math.ceil((longest - shortest + 1) / MAX_LENGTH_BUCKETS),
  );

  const buckets = Array.from(
    { length: Math.floor((longest - shortest) / width) + 1 },
    (_, index) => ({
      from: shortest + index * width,
      to: shortest + (index + 1) * width - 1,
      wins: Array.from({ length: teams }, () => 0),
      draws: 0,
    }),
  );

  for (const { moves, winner } of outcomes) {
    const bucket = buckets[Math.floor((moves - shortest) / width)];

    if (!bucket) continue;

    if (winner === null) bucket.draws += 1;
    else bucket.wins[winner] = (bucket.wins[winner] ?? 0) + 1;
  }

  return buckets;
};

type FighterTotals = {
  readonly name: string;
  readonly team: number;
  survived: number;
  wins: number;
  hpLeft: number;
  hpLeftOnWin: number;
  moves: number;
  strikes: number;
  crits: number;
  evaded: number;
  parried: number;
  blocked: number;
  pierced: number;
  countered: number;
  stuns: number;
  casts: number;
  lostTurns: number;
  taken: Record<DamageSource, number>;
  healed: number;
  skillUses: Map<string, number>;
  ruleUses: Map<number, number>;
};

export type FightTally = {
  readonly outcomes: FightRecord[];
  readonly hpByMove: (readonly number[])[][];
  readonly wins: number[];
  draws: number;
  readonly fighters: FighterTotals[];
};

const COUNTED_TOTALS = [
  "survived",
  "wins",
  "hpLeft",
  "hpLeftOnWin",
  "moves",
  "strikes",
  "crits",
  "evaded",
  "parried",
  "blocked",
  "pierced",
  "countered",
  "stuns",
  "casts",
  "lostTurns",
  "healed",
] as const satisfies readonly (keyof FighterTotals)[];

const DAMAGE_SOURCES = [
  "strike",
  "skill",
  "overTime",
] as const satisfies readonly DamageSource[];

const maxHpOf = (setup: FightSetup) =>
  withAllyHealth(setup.teams).flatMap((team) =>
    team.map((combatant) => combatant.hp),
  );

const emptyTally = (setup: FightSetup): FightTally => ({
  outcomes: [],
  hpByMove: [],
  wins: setup.teams.map(() => 0),
  draws: 0,
  fighters: setup.teams.flatMap((team, teamIndex) =>
    team.map((combatant) => ({
      name: combatant.name,
      team: teamIndex,
      survived: 0,
      wins: 0,
      hpLeft: 0,
      hpLeftOnWin: 0,
      moves: 0,
      strikes: 0,
      crits: 0,
      evaded: 0,
      parried: 0,
      blocked: 0,
      pierced: 0,
      countered: 0,
      stuns: 0,
      casts: 0,
      lostTurns: 0,
      taken: { strike: 0, skill: 0, overTime: 0 },
      healed: 0,
      skillUses: new Map<string, number>(),
      ruleUses: new Map<number, number>(),
    })),
  ),
});

const addUses = <Key>(
  into: Map<Key, number>,
  from: ReadonlyMap<Key, number>,
) => {
  for (const [key, uses] of from) into.set(key, (into.get(key) ?? 0) + uses);
};

export const tallyFights = (
  setup: FightSetup,
  seed: number,
  from: number,
  to: number,
): FightTally => {
  const maxHp = maxHpOf(setup);
  const tally = emptyTally(setup);
  const { fighters, outcomes, hpByMove, wins } = tally;
  let fightHp: (readonly number[])[] = [];
  let hp = [...maxHp];

  const trackHp = (
    next: readonly number[],
    source: DamageSource,
    healed: { index: number; amount: number },
  ) => {
    next.forEach((value, index) => {
      const fighter = fighters[index];

      const lost =
        (hp[index] ?? value) -
        value +
        (index === healed.index ? healed.amount : 0);

      if (fighter && lost > 0) fighter.taken[source] += lost;
    });

    hp = [...next];
  };

  const sharesOf = (values: readonly number[]) =>
    values.map((value, index) => value / Math.max(1, maxHp[index] ?? 0));

  const tallyEvent = (event: FightEvent) => {
    const actor = fighters[event.actor];

    if (!actor) return;

    switch (event.kind) {
      case "strike":
        actor.strikes += 1;

        if (event.crit) actor.crits += 1;

        if (event.evaded) actor.evaded += 1;

        if (event.parried) actor.parried += 1;

        if (event.blocked > 0) actor.blocked += 1;

        if (event.pierced) actor.pierced += 1;

        if (event.countered) actor.countered += 1;

        if (event.stun) actor.stuns += 1;
        trackHp(event.hp, "strike", {
          index: event.target,
          amount: event.lastHeal,
        });
        break;
      case "skill":
        actor.casts += 1;
        trackHp(event.hp, "skill", {
          index: event.target,
          amount: event.lastHeal,
        });
        break;
      case "damageOverTime":
        trackHp(event.hp, "overTime", {
          index: event.actor,
          amount: event.lastHeal,
        });
        break;
      case "lostTurn":
        actor.lostTurns += 1;
        break;
      default:
        hp = [...event.hp];
    }
  };

  const record: FightRecorder = (event, states) => {
    tallyEvent(event);

    const move = states.reduce((total, state) => total + state.moves, 0);

    for (let missing = fightHp.length; missing < move; missing += 1) {
      fightHp.push(fightHp.at(-1) ?? hp);
    }

    fightHp[move] = hp;
  };

  const add = (result: FightResult, fightSeedValue: number) => {
    outcomes.push({
      seed: fightSeedValue,
      winner: result.winner,
      moves: result.moves,
      hpLeft: sharesOf(result.fighters.map((outcome) => outcome.hpLeft)),
    });
    hpByMove.push(fightHp);
    fightHp = [];

    if (result.winner === null) tally.draws += 1;
    else wins[result.winner] = (wins[result.winner] ?? 0) + 1;

    result.fighters.forEach((outcome, index) => {
      const totals = fighters[index];

      if (!totals) return;

      const hpShare = outcome.hpLeft / Math.max(1, maxHp[index] ?? 0);

      totals.survived += outcome.alive ? 1 : 0;
      totals.hpLeft += hpShare;
      totals.moves += outcome.moves;
      totals.healed += outcome.healed;

      if (result.winner === totals.team) {
        totals.wins += 1;
        totals.hpLeftOnWin += hpShare;
      }

      addUses(totals.skillUses, outcome.skillUses);
      addUses(totals.ruleUses, outcome.ruleUses);
    });

    hp = [...maxHp];
  };

  for (let run = from; run < to; run += 1) {
    const fightSeedValue = fightSeed(seed, run);

    add(simulateFight(setup, fightSeedValue, record), fightSeedValue);
  }

  return tally;
};

export const mergeFightTallies = (
  setup: FightSetup,
  tallies: readonly FightTally[],
): FightTally => {
  const merged = emptyTally(setup);

  for (const tally of tallies) {
    merged.outcomes.push(...tally.outcomes);
    merged.hpByMove.push(...tally.hpByMove);
    merged.draws += tally.draws;

    tally.wins.forEach((count, team) => {
      merged.wins[team] = (merged.wins[team] ?? 0) + count;
    });

    tally.fighters.forEach((totals, index) => {
      const into = merged.fighters[index];

      if (!into) return;

      for (const key of COUNTED_TOTALS) into[key] += totals[key];

      for (const source of DAMAGE_SOURCES) {
        into.taken[source] += totals.taken[source];
      }

      addUses(into.skillUses, totals.skillUses);
      addUses(into.ruleUses, totals.ruleUses);
    });
  }

  return merged;
};

export const summarizeFights = (
  setup: FightSetup,
  { outcomes, hpByMove, wins, draws, fighters }: FightTally,
): FightSummary => {
  const maxHp = maxHpOf(setup);
  const runs = Math.max(1, outcomes.length);

  const sortedMoves = outcomes
    .map(({ moves }) => moves)
    .sort((left, right) => left - right);

  const per = (value: number) => value / runs;
  const rate = (count: number, total: number) => count / Math.max(1, total);

  return {
    runs: outcomes.length,
    fights: outcomes,
    winRate: wins.map(per),
    drawRate: per(draws),
    averageMoves: per(sortedMoves.reduce((total, moves) => total + moves, 0)),
    moves: {
      shortest: sortedMoves[0] ?? 0,
      p10: quantile(sortedMoves, 0.1),
      median: quantile(sortedMoves, 0.5),
      p90: quantile(sortedMoves, 0.9),
      longest: sortedMoves.at(-1) ?? 0,
    },
    lengths: lengthBuckets(outcomes, setup.teams.length, sortedMoves),
    hpAfterMove: hpBands(outcomes, hpByMove, maxHp, sortedMoves.at(-1) ?? 0),
    fighters: fighters.map((totals, index) => ({
      name: totals.name,
      team: totals.team,
      maxHp: maxHp[index] ?? 0,
      survivalRate: per(totals.survived),
      averageHpLeft: per(totals.hpLeft),
      averageHpLeftOnWin:
        totals.wins > 0 ? totals.hpLeftOnWin / totals.wins : null,
      averageMoves: per(totals.moves),
      averageStrikes: per(totals.strikes),
      averageCasts: per(totals.casts),
      averageLostTurns: per(totals.lostTurns),
      critRate: rate(totals.crits, totals.strikes),
      evadedRate: rate(totals.evaded, totals.strikes),
      parriedRate: rate(totals.parried, totals.strikes),
      blockedRate: rate(totals.blocked, totals.strikes),
      pierceRate: rate(totals.pierced, totals.strikes - totals.evaded),
      counteredRate: rate(totals.countered, totals.strikes),
      stunRate: rate(totals.stuns, totals.strikes),
      averageTaken: {
        strike: per(totals.taken.strike),
        skill: per(totals.taken.skill),
        overTime: per(totals.taken.overTime),
      },
      averageHealed: per(totals.healed),
      skillUsesPerMove: new Map(
        [...totals.skillUses].map(([name, uses]) => [
          name,
          rate(uses, totals.moves),
        ]),
      ),
      averageRuleUses: new Map(
        [...totals.ruleUses].map(([rule, uses]) => [rule, per(uses)]),
      ),
    })),
  };
};

export const simulateFights = (
  setup: FightSetup,
  options: { readonly runs: number; readonly seed: number },
): FightSummary =>
  summarizeFights(setup, tallyFights(setup, options.seed, 0, options.runs));
