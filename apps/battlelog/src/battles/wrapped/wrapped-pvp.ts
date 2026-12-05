import {
  WRAPPED_LEGENDARY_BONUSES,
  WRAPPED_TEST_WORLD,
  type WrappedPvp,
  type WrappedYearOfUser,
} from "@lootlog/schema/wrapped";
import { Effect } from "effect";
import type { BattleAnalyticsQuery } from "#src/battles/analytics/battle-analytics-query.service";
import type { BattleAnalyticsRead } from "#src/battles/analytics/battle-analytics-read.service";
import type { BattleReadBudget } from "#src/database/battle-read-budget";

type DuelTotal =
  | "damageDealt"
  | "criticalHits"
  | "evasions"
  | "blocks"
  | (typeof WRAPPED_LEGENDARY_BONUSES)[number];

export interface WrappedDuel {
  readonly world: string;
  readonly fled: boolean;
  readonly won: boolean;
  readonly lost: boolean;
  readonly level: number;
  readonly opponentId: string | null;
  readonly opponentName: string | null;
  readonly opponentLevel: number | null;
  readonly totals: Readonly<Record<DuelTotal, number>>;
}

interface OpponentRecord {
  readonly name: string;
  readonly wins: number;
  readonly losses: number;
}

const mostFrequent = (
  opponents: Iterable<OpponentRecord>,
  outcome: "wins" | "losses",
) => {
  let top: OpponentRecord | null = null;

  for (const opponent of opponents)
    if (opponent[outcome] > (top?.[outcome] ?? 0)) top = opponent;

  return top;
};

export const summarizeWrappedPvp = (
  duels: ReadonlyArray<WrappedDuel>,
): WrappedPvp => {
  const sumOf = (total: DuelTotal) =>
    duels.reduce((sum, duel) => sum + duel.totals[total], 0);

  const opponents = new Map<string, OpponentRecord>();
  let wins = 0;
  let losses = 0;
  let winStreak = 0;
  let longestWinStreak = 0;
  let giantSlain: WrappedPvp["giantSlain"] = null;

  for (const duel of duels) {
    if (duel.won) wins += 1;

    if (duel.lost) losses += 1;

    if (!duel.fled) {
      winStreak = duel.won ? winStreak + 1 : 0;
      longestWinStreak = Math.max(longestWinStreak, winStreak);
    }

    if (
      duel.opponentId === null ||
      duel.opponentName === null ||
      duel.opponentLevel === null
    )
      continue;

    const opponentKey = `${duel.world}:${duel.opponentId}`;
    const known = opponents.get(opponentKey);

    opponents.set(opponentKey, {
      name: duel.opponentName,
      wins: (known?.wins ?? 0) + Number(duel.won),
      losses: (known?.losses ?? 0) + Number(duel.lost),
    });

    const levelGap = duel.opponentLevel - duel.level;

    if (duel.won && levelGap > (giantSlain?.levelGap ?? 0))
      giantSlain = { name: duel.opponentName, levelGap };
  }

  const nemesis = mostFrequent(opponents.values(), "losses");
  const favouriteVictim = mostFrequent(opponents.values(), "wins");

  return {
    battles: duels.length,
    wins,
    losses,
    longestWinStreak,
    damageDealt: sumOf("damageDealt"),
    criticalHits: sumOf("criticalHits"),
    evasions: sumOf("evasions"),
    blocks: sumOf("blocks"),
    nemesis: nemesis && { name: nemesis.name, losses: nemesis.losses },
    favouriteVictim: favouriteVictim && {
      name: favouriteVictim.name,
      wins: favouriteVictim.wins,
    },
    giantSlain,
    legendaryBonuses: WRAPPED_LEGENDARY_BONUSES.map((bonus) => ({
      bonus,
      count: sumOf(bonus),
    }))
      .filter(({ count }) => count > 0)
      .sort((left, right) => right.count - left.count),
  };
};

export const makeWrappedPvp =
  (
    reads: Pick<BattleAnalyticsRead, "getDuels">,
    queryModule: Pick<BattleAnalyticsQuery, "getCharacterIds">,
    read: BattleReadBudget,
  ) =>
  (year: WrappedYearOfUser) =>
    Effect.gen(function* () {
      const characterIds = yield* queryModule.getCharacterIds(year.userId, {});

      if (characterIds.length === 0) return summarizeWrappedPvp([]);

      return summarizeWrappedPvp(
        yield* reads.getDuels(
          year.userId,
          {
            startDate: year.start,
            endDate: new Date(Date.parse(year.end) - 1).toISOString(),
          },
          characterIds,
          WRAPPED_TEST_WORLD,
        ),
      );
    }).pipe(read);

export type WrappedPvpRead = ReturnType<typeof makeWrappedPvp>;
