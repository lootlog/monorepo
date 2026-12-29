import { DateTimeString } from "@lootlog/schema/http-scalars";
import type { DeepMutable } from "#src/battles/battle-response-types";
import { Schema } from "effect";

const ProfessionWinRateResponseSchema = Schema.Struct({
  prof: Schema.String,
  wins: Schema.Finite,
  losses: Schema.Finite,
  totalBattles: Schema.Finite,
  winRate: Schema.Finite,
});

const HeadToHeadRecordResponseSchema = Schema.Struct({
  opponentId: Schema.String,
  opponentName: Schema.String,
  opponentIcon: Schema.String,
  opponentProf: Schema.String,
  opponentLvl: Schema.Finite,
  lastBattleResult: Schema.Literals(["won", "lost", "flee"]),
  wins: Schema.Finite,
  losses: Schema.Finite,
  totalBattles: Schema.Finite,
  winRate: Schema.Finite,
  lastBattleDate: DateTimeString,
  totalRatingDelta: Schema.optionalKey(Schema.Finite),
  avgRatingDelta: Schema.optionalKey(Schema.Finite),
});

const StreakResponseSchema = Schema.Struct({
  current: Schema.Struct({
    type: Schema.Literals(["wins", "losses", "none"]),
    count: Schema.Finite,
  }),
  longest: Schema.Struct({
    wins: Schema.Finite,
    losses: Schema.Finite,
  }),
});

const BattleDurationStatsResponseSchema = Schema.Struct({
  avgWinDuration: Schema.Finite,
  avgLossDuration: Schema.Finite,
  fastest: Schema.NullOr(
    Schema.Struct({
      duration: Schema.Finite,
      battleId: Schema.String,
    }),
  ),
  longest: Schema.NullOr(
    Schema.Struct({
      duration: Schema.Finite,
      battleId: Schema.String,
    }),
  ),
});

const calendarDate = Schema.String.annotate({ format: "date" });

const PhGrowthDayResponseSchema = Schema.Struct({
  date: calendarDate,
  ph: Schema.Array(Schema.Finite),
});

const RatingGrowthDayResponseSchema = Schema.Struct({
  date: calendarDate,
  ratings: Schema.Array(Schema.Finite),
  deltas: Schema.Array(Schema.Finite),
});

const AbyssSeasonResponseSchema = Schema.Struct({
  id: Schema.String,
  startedAt: DateTimeString,
  endedAt: DateTimeString,
  totalBattles: Schema.Finite,
  wins: Schema.Finite,
  losses: Schema.Finite,
  winRate: Schema.Finite,
  totalRatingDelta: Schema.Finite,
  peakRating: Schema.NullOr(Schema.Finite),
  totalPointsGained: Schema.NullOr(Schema.Finite),
});

const CombatProfileSummaryResponseSchema = Schema.Struct({
  totalBattles: Schema.Finite,
  wins: Schema.Finite,
  losses: Schema.Finite,
  winRate: Schema.Finite,
  totalPH: Schema.Finite,
  totalRatingDelta: Schema.Finite,
  avgTurns: Schema.Finite,
  avgDuration: Schema.Finite,
  damagePerTurn: Schema.Finite,
  controlRate: Schema.Finite,
});

const CombatProfileResponseSchema = Schema.Struct({
  summary: CombatProfileSummaryResponseSchema,
});

export type HeadToHeadRecord = DeepMutable<
  typeof HeadToHeadRecordResponseSchema.Type
>;

const BattleRecordsSchema = Schema.Struct({
  streak: StreakResponseSchema,
  duration: BattleDurationStatsResponseSchema,
});

export type BattleRecords = typeof BattleRecordsSchema.Type;

export const emptyBattleRecords = (): BattleRecords => ({
  streak: {
    current: { type: "none", count: 0 },
    longest: { wins: 0, losses: 0 },
  },
  duration: {
    avgWinDuration: 0,
    avgLossDuration: 0,
    fastest: null,
    longest: null,
  },
});

export type AbyssSeason = DeepMutable<typeof AbyssSeasonResponseSchema.Type>;

export const BattleStatisticsResponseSchemas = {
  abyssSeason: AbyssSeasonResponseSchema,
  combatProfile: CombatProfileResponseSchema,
  records: BattleRecordsSchema,
  headToHead: Schema.Array(HeadToHeadRecordResponseSchema),
  phGrowth: PhGrowthDayResponseSchema,
  professionWinRate: ProfessionWinRateResponseSchema,
  ratingGrowth: RatingGrowthDayResponseSchema,
} as const;
