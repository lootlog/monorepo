import {
  encodeEquipmentSet,
  type EquipmentSet,
} from "@lootlog/domain/equipment-set";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { sumBy } from "es-toolkit";
import type { FightScore, Fighters } from "@/lib/fight/fight-run";
import type { FightScorer, FightSettler } from "@/lib/fight/fight-scorer";
import type { AiPolicy } from "@/lib/fight/fight-skills";
import type { FighterProfile } from "@/lib/fight/fighter-profile";
import { opponentWeight, type OpponentCounts } from "./build-settings";

const scheduleOf = (
  opponents: readonly FighterProfile[],
  counts: OpponentCounts,
  runs: number,
) => {
  const professions = PROFESSION_SHORTNAMES.flatMap((profession) => {
    const variants = opponents.flatMap((opponent, index) =>
      opponent.profession === profession ? [index] : [],
    );

    const weight = opponentWeight(profession, counts);

    return variants.length && weight > 0
      ? [{ variants, weight, balance: 0, next: 0 }]
      : [];
  });

  if (professions.length === 0) return null;

  const total = sumBy(professions, ({ weight }) => weight);
  const shares = opponents.map(() => 0);

  const order = Array.from({ length: runs }, () => {
    for (const group of professions) group.balance += group.weight;

    const selected = professions.reduce((best, group) =>
      group.balance > best.balance ? group : best,
    );

    selected.balance -= total;

    const index =
      selected.variants[selected.next % selected.variants.length] ?? 0;

    selected.next += 1;

    const offset = shares[index] ?? 0;

    shares[index] = offset + 1;

    return { index, offset };
  });

  return { shares, order };
};

type Schedule = NonNullable<ReturnType<typeof scheduleOf>>;

const pooledScore = (
  scores: readonly (FightScore | undefined)[],
  order: Schedule["order"],
): FightScore => {
  const runs = order.length;

  const outcomes = Float32Array.from(
    order,
    ({ index, offset }) => scores[index]?.outcomes[offset] ?? 0,
  );

  const pooled = (valueOf: (score: FightScore) => number) =>
    sumBy(scores, (score) =>
      score ? valueOf(score) * score.outcomes.length : 0,
    ) / runs;

  return {
    winRate: pooled(({ winRate }) => winRate),
    margin: pooled(({ margin }) => margin),
    score: pooled(({ score }) => score),
    outcomes,
  };
};

export type CandidateScorer = (
  ...args: [...Parameters<FightScorer>, set?: EquipmentSet]
) => ReturnType<FightScorer>;

export const rosterScorer = (
  opponents: readonly FighterProfile[],
  scorer: {
    readonly score: FightScorer;
    readonly settle: FightSettler;
    readonly record?: (
      encoded: string,
      seed: number,
      scores: readonly (FightScore | undefined)[],
      fighters: Fighters,
    ) => void;
  },
  counts: OpponentCounts = {},
) => {
  const schedules = new Map<number, Schedule>();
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

  const score: CandidateScorer = async (fighters, runs, seed, set) => {
    if (!opponents.length || !runs) return null;

    const schedule = schedules.get(runs) ?? scheduleOf(opponents, counts, runs);

    if (!schedule) return null;

    schedules.set(runs, schedule);

    const scores = await Promise.all(
      opponents.map((opponent, index) => {
        const share = schedule.shares[index];

        return share
          ? scorer.score(against(fighters, opponent, index), share, seed)
          : undefined;
      }),
    );

    const known = scores.filter((entry) => entry !== null);

    if (known.length !== scores.length) return null;

    if (set) scorer.record?.(encodeEquipmentSet(set), seed, known, fighters);

    return pooledScore(known, schedule.order);
  };

  return { score, settle };
};
