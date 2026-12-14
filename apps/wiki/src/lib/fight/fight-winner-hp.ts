import type { FightRecord } from "./fight-summary";

export type WinnerHpBucket = {
  readonly from: number;
  readonly to: number;
  readonly wins: readonly number[];
};

const WINNER_HP_BUCKETS = 20;

export const winnerHpBuckets = (
  fights: readonly FightRecord[],
  teams: number,
): WinnerHpBucket[] => {
  const buckets = Array.from({ length: WINNER_HP_BUCKETS }, (_, index) => ({
    from: index / WINNER_HP_BUCKETS,
    to: (index + 1) / WINNER_HP_BUCKETS,
    wins: Array.from({ length: teams }, () => 0),
  }));

  for (const { winner, hpLeft } of fights) {
    if (winner === null) continue;

    const bucket =
      buckets[
        Math.min(
          WINNER_HP_BUCKETS - 1,
          Math.floor((hpLeft[winner] ?? 0) * WINNER_HP_BUCKETS),
        )
      ];

    if (bucket) bucket.wins[winner] = (bucket.wins[winner] ?? 0) + 1;
  }

  return buckets;
};
