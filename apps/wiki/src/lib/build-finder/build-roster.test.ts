import { describe, expect, it } from "vitest";
import { EMPTY_EQUIPMENT_SET } from "@lootlog/domain/equipment-set";
import { type Fighters, scoreLead } from "@/lib/fight/fight-run";
import type { FightScorer, FightSettler } from "@/lib/fight/fight-scorer";
import type { AiPolicy } from "@/lib/fight/fight-skills";
import { setFighterProfile } from "@/lib/fight/fighter-profile";
import { rosterScorer } from "./build-roster";

const profileAt = (level: number) => {
  const profile = setFighterProfile(
    { ...EMPTY_EQUIPMENT_SET, profession: "w", level },
    new Map(),
    [],
  );

  if (!profile) throw new Error("A warrior always has a profile.");

  return profile;
};

const WEAK = profileAt(40);

const TOUGH = profileAt(90);

const policy = (healBelow: number): AiPolicy => ({
  idle: new Set(),
  weights: new Map(),
  finishAt: new Map(),
  healBelow,
  restoreBelow: 0,
});

const LEARNED = { weak: policy(0.2), tough: policy(0.6) };

const fighters = (learned?: AiPolicy): Fighters => {
  const mine = profileAt(60);

  return {
    mine: {
      ...mine,
      tactics: { ...mine.tactics, fallback: "ai", policy: learned },
    },
    opponent: WEAK,
    names: { mine: "mine", opponent: "opponent" },
    levelAdvantage: true,
  };
};

const scoreByOpponent: FightScorer = ({ opponent }, runs) => {
  const won = opponent === WEAK ? 1 : 0;

  return Promise.resolve({
    winRate: won,
    margin: won,
    score: won,
    outcomes: new Float32Array(runs).fill(won),
  });
};

const settleByOpponent: FightSettler = (unsettled) =>
  Promise.resolve({
    ...unsettled,
    mine: {
      ...unsettled.mine,
      tactics: {
        ...unsettled.mine.tactics,
        policy: unsettled.opponent === WEAK ? LEARNED.weak : LEARNED.tough,
      },
    },
  });

describe("rosterScorer", () => {
  it("splits the fights evenly between the opponents and pools their outcomes", async () => {
    const roster = rosterScorer([WEAK, TOUGH], {
      score: scoreByOpponent,
      settle: settleByOpponent,
    });

    const score = await roster.score(fighters(), 200, 1);

    expect(score?.winRate).toBe(0.5);
    expect(score?.outcomes).toHaveLength(200);
  });

  it("lines up a short score fight by fight with the start of a longer one", async () => {
    const roster = rosterScorer([WEAK, TOUGH], {
      score: scoreByOpponent,
      settle: settleByOpponent,
    });

    const [short, long] = await Promise.all([
      roster.score(fighters(), 200, 1),
      roster.score(fighters(), 4000, 1),
    ]);

    if (!short || !long) throw new Error("Both opponents are always scored.");

    expect(scoreLead(long, short)).toBe(0);
  });

  it("fights each opponent with the tactics learned against that opponent", async () => {
    const faced: [unknown, unknown][] = [];

    const roster = rosterScorer([WEAK, TOUGH], {
      score: (scored, runs, seed) => {
        faced.push([scored.opponent, scored.mine.tactics.policy]);

        return scoreByOpponent(scored, runs, seed);
      },
      settle: settleByOpponent,
    });

    const settled = await roster.settle(fighters());

    await roster.score(fighters(settled?.mine.tactics.policy), 200, 1);

    expect(faced).toEqual([
      [WEAK, LEARNED.weak],
      [TOUGH, LEARNED.tough],
    ]);
  });

  it("keeps each search on the tactics from its own settlement", async () => {
    const faced: [unknown, unknown][] = [];

    const roster = rosterScorer([WEAK, TOUGH], {
      score: (scored, runs, seed) => {
        faced.push([scored.opponent, scored.mine.tactics.policy?.healBelow]);

        return scoreByOpponent(scored, runs, seed);
      },
      settle: (unsettled) =>
        Promise.resolve({
          ...unsettled,
          mine: {
            ...unsettled.mine,
            tactics: {
              ...unsettled.mine.tactics,
              policy: policy(
                unsettled.mine.level + (unsettled.opponent === WEAK ? 0 : 1),
              ),
            },
          },
        }),
    });

    const first = await roster.settle(fighters());

    await roster.settle({
      ...fighters(),
      mine: { ...fighters().mine, level: 80 },
    });

    await roster.score(fighters(first?.mine.tactics.policy), 200, 1);

    expect(faced).toEqual([
      [WEAK, 60],
      [TOUGH, 61],
    ]);
  });

  it("stops when one of the opponents could not be scored", async () => {
    const roster = rosterScorer([WEAK, TOUGH], {
      score: (scored, runs, seed) =>
        scored.opponent === TOUGH
          ? Promise.resolve(null)
          : scoreByOpponent(scored, runs, seed),
      settle: settleByOpponent,
    });

    expect(await roster.score(fighters(), 200, 1)).toBeNull();
  });
});
