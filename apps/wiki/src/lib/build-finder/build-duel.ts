import { orderBy, uniq, uniqBy } from "es-toolkit";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { type FightScore, scoreLead } from "@/lib/fight/fight-run";

export type Scored = {
  readonly set: EquipmentSet;
  readonly score: FightScore;
};

type Rescore = (set: EquipmentSet, runs: number) => Promise<FightScore>;

const DUEL_GROWTH = [4, 20];

const MAX_DUEL_RUNS = 4000;

const TRAILING_LEAD = 0.5;

const SETTLED_LEAD = 3;

const WINNING_LEAD = 2;

const PLAYOFF_SEATS = 4;

const duelRunsOf = (searchRuns: number) =>
  uniq(
    DUEL_GROWTH.map((growth) => Math.min(MAX_DUEL_RUNS, searchRuns * growth)),
  ).filter((runs) => runs > searchRuns);

const ranked = (contenders: readonly Scored[]) =>
  orderBy(contenders, [({ score }) => score.score], ["desc"]);

const SURVIVOR_SHARE = 0.25;

const MIN_SURVIVORS = 3;

const CLEAR_WIN_RATE_GAP = 0.1;

export const screenedSets = (
  contenders: readonly Scored[],
  groupOf: (set: EquipmentSet) => string,
) => {
  const field = ranked(contenders);
  const [leader] = field;

  if (!leader) return [];

  const seats = Math.max(
    MIN_SURVIVORS,
    Math.ceil(field.length * SURVIVOR_SHARE),
  );

  const competitive = field
    .slice(0, seats)
    .filter(
      ({ score }, index) =>
        index < MIN_SURVIVORS ||
        leader.score.winRate - score.winRate < CLEAR_WIN_RATE_GAP ||
        score.outcomes.length !== leader.score.outcomes.length ||
        scoreLead(leader.score, score) < SETTLED_LEAD ||
        score.outcomes.some(
          (result, run) =>
            result > 0.5 && (leader.score.outcomes[run] ?? 0) < 0.5,
        ),
    );

  return uniq([
    ...competitive,
    ...uniqBy(field, ({ set }) => groupOf(set)),
  ]).map(({ set }) => set);
};

export const highest = (start: Scored, rivals: readonly Scored[]) =>
  rivals.reduce(
    (best, rival) => (rival.score.score > best.score.score ? rival : best),
    start,
  );

export const playoff = async (
  first: Scored,
  rest: readonly Scored[],
  searchRuns: number,
  rescore: Rescore,
) => {
  let field = ranked([first, ...rest]).slice(0, PLAYOFF_SEATS);

  for (const runs of duelRunsOf(searchRuns)) {
    const [leader = first] = field;

    field = field.filter(
      (contender) => scoreLead(leader.score, contender.score) < SETTLED_LEAD,
    );

    if (field.length < 2) break;

    field = ranked(
      await Promise.all(
        field.map(async ({ set }) => ({
          set,
          score: await rescore(set, runs),
        })),
      ),
    );
  }

  return field[0] ?? first;
};

export const filled = (
  empty: Scored,
  choices: readonly Scored[],
  searchRuns: number,
  rescore: Rescore,
) => {
  const [first, ...rest] = choices.filter(
    ({ score }) =>
      score.winRate !== empty.score.winRate ||
      score.margin !== empty.score.margin,
  );

  return first
    ? playoff(first, rest, searchRuns, rescore)
    : Promise.resolve(choices[0] ?? empty);
};

export const settle = async (
  holder: Scored,
  challenger: Scored,
  searchRuns: number,
  rescore: Rescore,
) => {
  let kept = holder;
  let rival = challenger;

  for (const [round, runs] of duelRunsOf(searchRuns).entries()) {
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
