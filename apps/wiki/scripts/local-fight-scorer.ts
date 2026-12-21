import {
  countFights,
  fightScore,
  learnsAi,
  withSettledAi,
} from "@/lib/fight/fight-run";
import type { FightScorer, FightSettler } from "@/lib/fight/fight-scorer";

export const settle: FightSettler = (fighters) =>
  Promise.resolve(learnsAi(fighters) ? withSettledAi(fighters) : fighters);

export const localScore: FightScorer = async (unsettled, runs, seed) => {
  const fighters = await settle(unsettled);

  return fighters && fightScore([countFights(fighters, seed, 0, runs)], runs);
};
