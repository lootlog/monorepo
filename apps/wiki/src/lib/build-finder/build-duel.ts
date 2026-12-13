import { uniq } from "es-toolkit";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { type FightScore, scoreLead } from "@/lib/fight/fight-run";

export type Scored = {
  readonly set: EquipmentSet;
  readonly score: FightScore;
};

const DUEL_GROWTH = [4, 20];

const MAX_DUEL_RUNS = 4000;

const TRAILING_LEAD = 0.5;

const SETTLED_LEAD = 3;

const WINNING_LEAD = 2;

export const highest = (start: Scored, rivals: readonly Scored[]) =>
  rivals.reduce(
    (best, rival) => (rival.score.score > best.score.score ? rival : best),
    start,
  );

export const filled = (empty: Scored, choices: readonly Scored[]) => {
  const [first, ...rest] = choices.filter(
    ({ score }) =>
      score.winRate !== empty.score.winRate ||
      score.margin !== empty.score.margin,
  );

  return first ? highest(first, rest) : (choices[0] ?? empty);
};

export const settle = async (
  holder: Scored,
  challenger: Scored,
  searchRuns: number,
  rescore: (set: EquipmentSet, runs: number) => Promise<FightScore>,
) => {
  const duelRuns = uniq(
    DUEL_GROWTH.map((growth) => Math.min(MAX_DUEL_RUNS, searchRuns * growth)),
  ).filter((runs) => runs > searchRuns);

  let kept = holder;
  let rival = challenger;

  for (const [round, runs] of duelRuns.entries()) {
    const lead = scoreLead(rival.score, kept.score);

    if (round === 0 ? lead <= 0 : lead <= TRAILING_LEAD || lead >= SETTLED_LEAD)
      break;

    const [keptScore, rivalScore] = await Promise.all([
      rescore(kept.set, runs),
      rescore(rival.set, runs),
    ]);

    kept = { set: kept.set, score: keptScore };
    rival = { set: rival.set, score: rivalScore };
  }

  return scoreLead(rival.score, kept.score) >= WINNING_LEAD ? rival : kept;
};
