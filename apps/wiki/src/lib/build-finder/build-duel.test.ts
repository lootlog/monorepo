import { describe, expect, it } from "vitest";
import { EMPTY_EQUIPMENT_SET } from "@lootlog/domain/equipment-set";
import { filled, type Scored, screenedSets, settle } from "./build-duel";

const scored = (level: number, winRate: number): Scored => ({
  set: { ...EMPTY_EQUIPMENT_SET, level },
  score: {
    winRate,
    margin: 0,
    score: winRate,
    outcomes: Float32Array.of(winRate),
  },
});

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

const unscored = () => Promise.reject(new Error("No rematch expected."));

describe("screening a large pool", () => {
  it("drops clear losses but retains close contenders, specialists and group winners", () => {
    const field = Array.from({ length: 28 }, (_, index) => {
      const wins = [160, 159, 158, 150, 100, 80, 70][index] ?? 20;

      const { set, scoreOf } = fought(index + 1, (run) =>
        index === 5 ? run >= 200 - wins : run < wins,
      );

      return { set, score: scoreOf(200) };
    });

    const survivors = screenedSets(field, ({ level }) =>
      (level ?? 0) >= 8 ? "bow" : "sword",
    );

    expect(survivors.map(({ level }) => level)).toEqual([1, 2, 3, 4, 6, 8]);
  });
});

describe("filling an empty bonus or socket", () => {
  it("skips a choice that leaves every fight as it was", async () => {
    const empty = scored(1, 0.5);
    const unusedStat = scored(2, 0.5);
    const unluckyStat = scored(3, 0.48);

    expect(await filled(empty, [unusedStat, unluckyStat], 1, unscored)).toBe(
      unluckyStat,
    );
  });

  it("still fills the slot when no choice changes a fight", async () => {
    const empty = scored(1, 0.5);
    const unusedStat = scored(2, 0.5);

    expect(await filled(empty, [unusedStat, scored(3, 0.5)], 1, unscored)).toBe(
      unusedStat,
    );
  });

  it("takes the choice that leads after rematches, not the luckier one on the search fights", async () => {
    const lucky = fought(2, (run) => run % 2 === 0 || run < 10);
    const better = fought(3, (run) => run % 2 === 0 || run % 50 === 1);
    const choices = [lucky, better];

    const winner = await filled(
      scored(1, 0.4),
      choices.map(({ set, scoreOf }) => ({ set, score: scoreOf(200) })),
      200,
      async (set, runs) =>
        (choices.find((choice) => choice.set === set) ?? lucky).scoreOf(runs),
    );

    expect(winner.set).toBe(better.set);
  });
});

describe("settling a close choice", () => {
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
