import { BattleId } from "#src/battles/battle-id";
import { Effect, Schema } from "effect";
import { BattlePaginationFields } from "#src/battles/catalog/query-battles";
import {
  DateTimeString,
  PositiveSafeInteger,
} from "@lootlog/schema/http-scalars";

export const QueryBattleStatisticsSchema = Schema.Struct({
  characterId: Schema.optionalKey(Schema.String),
  world: Schema.optionalKey(Schema.String),
  period: Schema.optionalKey(
    Schema.Literals(["24h", "3d", "7d", "14d", "30d", "90d", "180d", "all"]),
  ),
  minLevel: Schema.optionalKey(PositiveSafeInteger),
  maxLevel: Schema.optionalKey(PositiveSafeInteger),
  startDate: Schema.optionalKey(DateTimeString),
  endDate: Schema.optionalKey(DateTimeString),
  ph: Schema.optionalKey(Schema.Boolean),
  matchmaking: Schema.optionalKey(Schema.Boolean),
});

export type BattleStatisticsQuery = typeof QueryBattleStatisticsSchema.Type;

export const QueryHeadToHeadSchema = Schema.Struct({
  ...QueryBattleStatisticsSchema.fields,
  ...BattlePaginationFields,
  size: PositiveSafeInteger.check(Schema.isLessThanOrEqualTo(200))
    .annotate({ default: 20 })
    .pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(20))),
  sortBy: Schema.Literals([
    "wins",
    "losses",
    "totalBattles",
    "winRate",
    "lastBattleDate",
    "totalRatingDelta",
    "avgRatingDelta",
  ])
    .annotate({ default: "totalBattles" })
    .pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed("totalBattles"))),
  search: Schema.optionalKey(Schema.String),
  minBattles: Schema.optionalKey(PositiveSafeInteger),
});

export type HeadToHeadQuery = typeof QueryHeadToHeadSchema.Type;

export const QueryPlayerVsPlayerSchema = Schema.Struct({
  ...QueryBattleStatisticsSchema.fields,
  cursor: BattlePaginationFields.cursor,
  size: BattlePaginationFields.size,
  includeTotal: BattlePaginationFields.includeTotal,
  opponentId: Schema.String,
  excludeBattleId: Schema.optionalKey(BattleId),
});

export type PlayerVsPlayerQuery = typeof QueryPlayerVsPlayerSchema.Type;

export const QueryAbyssSeasonsSchema = Schema.Struct({
  characterId: Schema.String,
  world: Schema.optionalKey(Schema.String),
});

export type AbyssSeasonsQuery = typeof QueryAbyssSeasonsSchema.Type;
