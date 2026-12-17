import { BattleListMeta, BattlePagination } from "../shared.js";
import * as Schema from "effect/Schema";
import {
  DateTimeString,
  FiniteNumber,
  JsonValue,
} from "@lootlog/schema/http-scalars";

const PlayerVsPlayerWarrior = Schema.Struct({
  name: Schema.String,
  lvl: FiniteNumber,
  prof: Schema.String,
  icon: Schema.String,
  fireDamage: FiniteNumber,
  frostDamage: FiniteNumber,
  lightningDamage: FiniteNumber,
  poisonDamageTaken: FiniteNumber,
  woundDamageTaken: FiniteNumber,
  critWoundDamageTaken: FiniteNumber,
});

export type BattleAnalyticsResponseDto = typeof BattleAnalyticsResponseDto.Type;

export const BattleAnalyticsResponseDto = Schema.Struct({
  totalBattles: FiniteNumber,
  wins: FiniteNumber,
  losses: FiniteNumber,
  winRatio: FiniteNumber,
  totalPH: FiniteNumber,
}).annotate({ identifier: "BattleAnalyticsResponseDto" });

export type AbyssSeasonResponseDto = typeof AbyssSeasonResponseDto.Type;

export const AbyssSeasonResponseDto = Schema.Struct({
  id: Schema.String,
  startedAt: DateTimeString,
  endedAt: DateTimeString,
  totalBattles: FiniteNumber,
  wins: FiniteNumber,
  losses: FiniteNumber,
  winRate: FiniteNumber,
  totalRatingDelta: FiniteNumber,
  peakRating: Schema.Union([FiniteNumber, Schema.Null]),
  totalPointsGained: Schema.Union([FiniteNumber, Schema.Null]),
}).annotate({ identifier: "AbyssSeasonResponseDto" });

export type CombatProfileResponseDto = typeof CombatProfileResponseDto.Type;

export const CombatProfileResponseDto = Schema.Struct({
  summary: Schema.Struct({
    totalBattles: FiniteNumber,
    wins: FiniteNumber,
    losses: FiniteNumber,
    winRate: FiniteNumber,
    totalPH: FiniteNumber,
    totalRatingDelta: FiniteNumber,
    avgTurns: FiniteNumber,
    avgDuration: FiniteNumber,
    damagePerTurn: FiniteNumber,
    mitigationRate: FiniteNumber,
    controlRate: FiniteNumber,
  }),
  damageMix: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      label: Schema.String,
      value: FiniteNumber,
      share: FiniteNumber,
    }),
  ),
  mitigationMix: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      label: Schema.String,
      value: FiniteNumber,
      share: FiniteNumber,
    }),
  ),
  spellUsage: Schema.Array(
    Schema.Struct({
      spell: Schema.String,
      skillId: Schema.Union([FiniteNumber, Schema.Null]),
      casts: FiniteNumber,
      share: FiniteNumber,
    }),
  ),
  matchupByProfession: Schema.Array(
    Schema.Struct({
      prof: Schema.String,
      wins: FiniteNumber,
      losses: FiniteNumber,
      totalBattles: FiniteNumber,
      winRate: FiniteNumber,
    }),
  ),
  phTrend: Schema.Array(
    Schema.Struct({
      date: DateTimeString,
      value: FiniteNumber,
      cumulativeValue: FiniteNumber,
      battleId: Schema.String,
    }),
  ),
  ratingTrend: Schema.Array(
    Schema.Struct({
      date: DateTimeString,
      value: FiniteNumber,
      cumulativeValue: FiniteNumber,
      battleId: Schema.String,
    }),
  ),
  highlights: Schema.Array(
    Schema.Struct({
      battleId: Schema.String,
      createdAt: DateTimeString,
      type: Schema.String,
      label: Schema.String,
      value: FiniteNumber,
    }),
  ),
}).annotate({ identifier: "CombatProfileResponseDto" });

export type ProfessionWinRateResponseDto =
  typeof ProfessionWinRateResponseDto.Type;

export const ProfessionWinRateResponseDto = Schema.Struct({
  prof: Schema.String,
  wins: FiniteNumber,
  losses: FiniteNumber,
  totalBattles: FiniteNumber,
  winRate: FiniteNumber,
}).annotate({ identifier: "ProfessionWinRateResponseDto" });

export type HeadToHeadPaginatedResponseDto =
  typeof HeadToHeadPaginatedResponseDto.Type;

export const HeadToHeadPaginatedResponseDto = Schema.Struct({
  records: Schema.Array(
    Schema.Struct({
      opponentId: Schema.String,
      opponentName: Schema.String,
      opponentIcon: Schema.String,
      opponentProf: Schema.String,
      opponentLvl: FiniteNumber,
      lastBattleResult: Schema.Literals(["won", "lost", "flee"]),
      lastBattleUserWarrior: PlayerVsPlayerWarrior,
      lastBattleOpponentWarrior: PlayerVsPlayerWarrior,
      wins: FiniteNumber,
      losses: FiniteNumber,
      totalBattles: FiniteNumber,
      winRate: FiniteNumber,
      lastBattleDate: DateTimeString,
      totalRatingDelta: Schema.optionalKey(FiniteNumber),
      avgRatingDelta: Schema.optionalKey(FiniteNumber),
    }),
  ),
  pagination: BattlePagination,
  meta: BattleListMeta,
}).annotate({ identifier: "HeadToHeadPaginatedResponseDto" });

export type StreakResponseDto = typeof StreakResponseDto.Type;

export const StreakResponseDto = Schema.Struct({
  current: Schema.Struct({
    type: Schema.Literals(["wins", "losses", "none"]),
    count: FiniteNumber,
  }),
  longest: Schema.Struct({
    wins: FiniteNumber,
    losses: FiniteNumber,
  }),
}).annotate({ identifier: "StreakResponseDto" });

export type BattleDurationStatsResponseDto =
  typeof BattleDurationStatsResponseDto.Type;

export const BattleDurationStatsResponseDto = Schema.Struct({
  avgWinDuration: FiniteNumber,
  avgLossDuration: FiniteNumber,
  fastest: Schema.Union([
    Schema.StructWithRest(
      Schema.Struct({
        duration: FiniteNumber,
        battleId: Schema.String,
      }),
      [Schema.Record(Schema.String, JsonValue)],
    ),
    Schema.Null,
  ]),
  longest: Schema.Union([
    Schema.StructWithRest(
      Schema.Struct({
        duration: FiniteNumber,
        battleId: Schema.String,
      }),
      [Schema.Record(Schema.String, JsonValue)],
    ),
    Schema.Null,
  ]),
}).annotate({ identifier: "BattleDurationStatsResponseDto" });

export type PhGrowthDataPointResponseDto =
  typeof PhGrowthDataPointResponseDto.Type;

export const PhGrowthDataPointResponseDto = Schema.Struct({
  date: DateTimeString,
  ph: FiniteNumber,
  cumulativePh: FiniteNumber,
  battleId: Schema.String,
}).annotate({ identifier: "PhGrowthDataPointResponseDto" });

export type RatingGrowthDataPointResponseDto =
  typeof RatingGrowthDataPointResponseDto.Type;

export const RatingGrowthDataPointResponseDto = Schema.Struct({
  date: DateTimeString,
  ratingDelta: FiniteNumber,
  rating: FiniteNumber,
  battleId: Schema.String,
}).annotate({ identifier: "RatingGrowthDataPointResponseDto" });

export type RatingDeltaByOpponentResponseDto =
  typeof RatingDeltaByOpponentResponseDto.Type;

export const RatingDeltaByOpponentResponseDto = Schema.Struct({
  opponentId: Schema.String,
  opponentName: Schema.String,
  opponentIcon: Schema.String,
  opponentProf: Schema.String,
  opponentLvl: FiniteNumber,
  totalRatingDelta: FiniteNumber,
  wins: FiniteNumber,
  losses: FiniteNumber,
  totalBattles: FiniteNumber,
  avgRatingDelta: FiniteNumber,
  lastBattleDate: DateTimeString,
}).annotate({ identifier: "RatingDeltaByOpponentResponseDto" });

export type PlayerVsPlayerPaginatedResponseDto =
  typeof PlayerVsPlayerPaginatedResponseDto.Type;

export const PlayerVsPlayerPaginatedResponseDto = Schema.Struct({
  battles: Schema.Array(
    Schema.Struct({
      battleId: Schema.String,
      createdAt: DateTimeString,
      duration: FiniteNumber,
      winner: Schema.String,
      loser: Schema.String,
      hasFlee: Schema.Boolean,
      matchmaking: Schema.Boolean,
      ratingDelta: Schema.Union([FiniteNumber, Schema.Null]),
      userRating: Schema.Union([FiniteNumber, Schema.Null]),
      opponentRating: Schema.Union([FiniteNumber, Schema.Null]),
      userWarrior: PlayerVsPlayerWarrior,
      opponentWarrior: PlayerVsPlayerWarrior,
    }),
  ),
  pagination: BattlePagination,
  meta: Schema.Struct({
    performance: Schema.Struct({
      queryTime: FiniteNumber,
      totalItems: Schema.optionalKey(FiniteNumber),
    }),
  }),
}).annotate({ identifier: "PlayerVsPlayerPaginatedResponseDto" });

export type BattleWarriorsSearchResponseDto =
  typeof BattleWarriorsSearchResponseDto.Type;

export const BattleWarriorsSearchResponseDto = Schema.Struct({
  warriors: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      icon: Schema.String,
      prof: Schema.String,
      lvl: FiniteNumber,
    }),
  ),
}).annotate({ identifier: "BattleWarriorsSearchResponseDto" });
