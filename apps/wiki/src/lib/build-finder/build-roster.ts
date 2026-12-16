import { sumBy } from "es-toolkit";
import type { FightScore, Fighters } from "@/lib/fight/fight-run";
import type { FightScorer, FightSettler } from "@/lib/fight/fight-scorer";
import type { AiPolicy } from "@/lib/fight/fight-skills";
import type { FighterProfile } from "@/lib/fight/fighter-profile";

const pooledScore = (scores: readonly FightScore[]): FightScore => {
  const runs = sumBy(scores, ({ outcomes }) => outcomes.length);
  const outcomes = new Float32Array(runs);
  const longest = Math.max(...scores.map((score) => score.outcomes.length));

  let filled = 0;

  for (let run = 0; run < longest; run += 1) {
    for (const score of scores) {
      if (run < score.outcomes.length) {
        outcomes[filled] = score.outcomes[run] ?? 0;
        filled += 1;
      }
    }
  }

  const pooled = (valueOf: (score: FightScore) => number) =>
    sumBy(scores, (score) => valueOf(score) * score.outcomes.length) / runs;

  return {
    winRate: pooled(({ winRate }) => winRate),
    margin: pooled(({ margin }) => margin),
    score: pooled(({ score }) => score),
    outcomes,
  };
};

export const rosterScorer = (
  opponents: readonly FighterProfile[],
  scorer: { readonly score: FightScorer; readonly settle: FightSettler },
) => {
  const learnedBy = new WeakMap<AiPolicy, readonly (AiPolicy | undefined)[]>();

  const against = (
    fighters: Fighters,
    opponent: FighterProfile,
    index: number,
  ): Fighters => {
    const { policy } = fighters.mine.tactics;
    const learned = policy && learnedBy.get(policy);

    return {
      ...fighters,
      opponent,
      mine: learned
        ? {
            ...fighters.mine,
            tactics: { ...fighters.mine.tactics, policy: learned[index] },
          }
        : fighters.mine,
    };
  };

  const settle: FightSettler = async (fighters) => {
    const settled = await Promise.all(
      opponents.map((opponent) => scorer.settle({ ...fighters, opponent })),
    );

    const policies = settled.map((entry) => entry?.mine.tactics.policy);
    const [first] = settled;

    if (!first || settled.includes(null)) return null;

    const lead = policies[0] && { ...policies[0] };

    if (!lead) return { ...fighters, mine: first.mine };

    learnedBy.set(lead, policies);

    return {
      ...fighters,
      mine: {
        ...first.mine,
        tactics: { ...first.mine.tactics, policy: lead },
      },
    };
  };

  const score: FightScorer = async (fighters, runs, seed) => {
    const share = Math.ceil(runs / opponents.length);

    const scores = await Promise.all(
      opponents.map((opponent, index) =>
        scorer.score(against(fighters, opponent, index), share, seed),
      ),
    );

    const known = scores.filter((entry) => entry !== null);

    return known.length === scores.length && known.length > 0
      ? pooledScore(known)
      : null;
  };

  return { score, settle };
};
