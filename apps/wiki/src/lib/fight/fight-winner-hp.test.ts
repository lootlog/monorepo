import { describe, expect, test } from "vitest";
import { winnerHpBuckets } from "./fight-winner-hp";
import type { FightRecord } from "./fight-summary";

const fight = (
  winner: number | null,
  moves: number,
  hpLeft: readonly number[],
): FightRecord => ({ seed: 0, winner, moves, hpLeft });

const FIGHTS = [
  fight(0, 12, [0.6, 0]),
  fight(0, 20, [0.05, 0]),
  fight(1, 9, [0, 0.9]),
  fight(1, 14, [0, 0.1]),
  fight(0, 13, [0.55, 0]),
];

describe("winnerHpBuckets", () => {
  test("counts each decided fight once, under its winner and that winner's life", () => {
    const buckets = winnerHpBuckets(
      [...FIGHTS, fight(null, 30, [0.5, 0.5]), fight(0, 8, [1, 0])],
      2,
    );

    expect(
      buckets.flatMap(({ from, wins }) =>
        wins.some((count) => count > 0) ? [[from, ...wins]] : [],
      ),
    ).toEqual([
      [0.05, 1, 0],
      [0.1, 0, 1],
      [0.55, 1, 0],
      [0.6, 1, 0],
      [0.9, 0, 1],
      [0.95, 1, 0],
    ]);
  });
});
