import { describe, expect, it } from "vitest";
import { EMPTY_EQUIPMENT_SET } from "@lootlog/domain/equipment-set";
import { filled, type Scored, settle } from "./build-duel";

const scored = (level: number, winRate: number): Scored => ({
  set: { ...EMPTY_EQUIPMENT_SET, level },
  score: {
    winRate,
    margin: 0,
    score: winRate,
    outcomes: Float32Array.of(winRate),
  },
});

describe("filling an empty bonus or socket", () => {
  it("skips a choice that leaves every fight as it was", () => {
    const empty = scored(1, 0.5);
    const unusedStat = scored(2, 0.5);
    const unluckyStat = scored(3, 0.48);

    expect(filled(empty, [unusedStat, unluckyStat])).toBe(unluckyStat);
  });

  it("still fills the slot when no choice changes a fight", () => {
    const empty = scored(1, 0.5);
    const unusedStat = scored(2, 0.5);

    expect(filled(empty, [unusedStat, scored(3, 0.5)])).toBe(unusedStat);
  });
});

describe("settling a close choice", () => {
  const fought = (level: number, wins: (run: number) => boolean) => {
    const scoreOf = (runs: number) => {
      const outcomes = Float32Array.from({ length: runs }, (_, run) =>
        wins(run) ? 1 : 0,
      );

      const winRate = outcomes.reduce((sum, won) => sum + won, 0) / runs;

      return { winRate, margin: 0, score: winRate, outcomes };
    };

    return { set: { ...EMPTY_EQUIPMENT_SET, level }, scoreOf };
  };

  it("takes a challenger that turns a few of the same fights into wins", async () => {
    const holder = fought(1, (run) => run % 2 === 0);
    const challenger = fought(2, (run) => run % 2 === 0 || run % 50 === 1);

    const winner = await settle(
      { set: holder.set, score: holder.scoreOf(200) },
      { set: challenger.set, score: challenger.scoreOf(200) },
      200,
      async (set, runs) =>
        (set === holder.set ? holder : challenger).scoreOf(runs),
    );

    expect(winner.set).toBe(challenger.set);
  });

  it("keeps the holder when the challenger only wins other fights", async () => {
    const holder = fought(1, (run) => run % 2 === 0);
    const challenger = fought(2, (run) => run % 2 === 1 || run % 50 === 0);

    const winner = await settle(
      { set: holder.set, score: holder.scoreOf(200) },
      { set: challenger.set, score: challenger.scoreOf(200) },
      200,
      async (set, runs) =>
        (set === holder.set ? holder : challenger).scoreOf(runs),
    );

    expect(winner.set).toBe(holder.set);
  });
});
