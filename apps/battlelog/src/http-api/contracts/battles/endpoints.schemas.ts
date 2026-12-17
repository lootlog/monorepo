import * as Schema from "effect/Schema";
import {
  BattleRawResponseDto_Output,
  BattleResponseDto_Output,
  BattleTimelineResponseDto_Output,
} from "../shared.js";
import {
  BattleCreatedResponseDto_Output,
  CreateBattleDto,
} from "./creation.schemas.js";
import {
  BattleCharactersResponseDto_Output,
  BattlesListResponseDto_Output,
} from "./catalog.schemas.js";
import {
  AbyssSeasonResponseDto_Output,
  BattleAnalyticsResponseDto_Output,
  BattleDurationStatsResponseDto_Output,
  BattleWarriorsSearchResponseDto_Output,
  CombatProfileResponseDto_Output,
  HeadToHeadPaginatedResponseDto_Output,
  PhGrowthDataPointResponseDto_Output,
  PlayerVsPlayerPaginatedResponseDto_Output,
  ProfessionWinRateResponseDto_Output,
  RatingDeltaByOpponentResponseDto_Output,
  RatingGrowthDataPointResponseDto_Output,
  StreakResponseDto_Output,
} from "./analytics.schemas.js";
import {
  BattleDeletedResponseDto_Output,
  UpdateBattleDto,
} from "./mutations.schemas.js";
import {
  DateTimeString,
  FiniteNumber,
  PositiveSafeInteger,
} from "@lootlog/schema/http-scalars";

const BattleAnalyticsQueryFields = {
  characterId: Schema.optionalKey(Schema.String),
  world: Schema.optionalKey(Schema.String),
  period: Schema.optionalKey(
    Schema.Literals(["24h", "3d", "7d", "14d", "30d", "90d", "180d", "all"]),
  ),
  minLevel: Schema.optionalKey(PositiveSafeInteger),
  maxLevel: Schema.optionalKey(PositiveSafeInteger),
  startDate: Schema.optionalKey(DateTimeString),
  endDate: Schema.optionalKey(DateTimeString),
  cursor: Schema.optionalKey(Schema.String),
  size: Schema.optionalKey(PositiveSafeInteger),
  sortBy: Schema.optionalKey(
    Schema.Literals([
      "wins",
      "losses",
      "totalBattles",
      "winRate",
      "lastBattleDate",
      "totalRatingDelta",
      "avgRatingDelta",
    ]).annotate({ default: "totalBattles" }),
  ),
  sortOrder: Schema.optionalKey(
    Schema.Literals(["asc", "desc"]).annotate({ default: "desc" }),
  ),
  includeTotal: Schema.optionalKey(Schema.Boolean),
  search: Schema.optionalKey(Schema.String),
  minBattles: Schema.optionalKey(PositiveSafeInteger),
  ph: Schema.optionalKey(Schema.Boolean),
  matchmaking: Schema.optionalKey(Schema.Boolean),
};

export type CreateBattleRequestJson = typeof CreateBattleRequestJson.Type;

export const CreateBattleRequestJson = CreateBattleDto;

export type CreateBattle201 = typeof CreateBattle201.Type;

export const CreateBattle201 = BattleCreatedResponseDto_Output;

export type GetDashboardBattlesQuery = typeof GetDashboardBattlesQuery.Type;

export const GetDashboardBattlesQuery = Schema.Struct({
  cursor: Schema.optionalKey(Schema.String),
  size: Schema.optionalKey(
    Schema.Number.annotate({ default: 20 })
      .check(Schema.isFinite().annotate({ expected: "a finite number" }))
      .check(
        Schema.isGreaterThanOrEqualTo(1).annotate({
          expected: "a value greater than or equal to 1",
        }),
      )
      .check(
        Schema.isLessThanOrEqualTo(100).annotate({
          expected: "a value less than or equal to 100",
        }),
      ),
  ),
  sortOrder: Schema.optionalKey(
    Schema.Literals(["asc", "desc"]).annotate({ default: "desc" }),
  ),
  includeTotal: Schema.optionalKey(Schema.Boolean),
  world: Schema.optionalKey(Schema.String),
  type: Schema.optionalKey(Schema.Array(Schema.Literals(["solo", "group"]))),
  userId: Schema.optionalKey(Schema.String),
  public: Schema.optionalKey(Schema.Boolean),
  characterId: Schema.optionalKey(Schema.Array(Schema.String)),
  search: Schema.optionalKey(Schema.String),
  result: Schema.optionalKey(
    Schema.Array(Schema.Literals(["won", "lost", "flee"])),
  ),
  ph: Schema.optionalKey(Schema.Boolean),
  matchmaking: Schema.optionalKey(Schema.Boolean),
  startDate: Schema.optionalKey(DateTimeString),
  endDate: Schema.optionalKey(DateTimeString),
  minLevel: Schema.optionalKey(
    FiniteNumber.check(
      Schema.isGreaterThanOrEqualTo(1).annotate({
        expected: "a value greater than or equal to 1",
      }),
    ).check(
      Schema.isLessThanOrEqualTo(1000).annotate({
        expected: "a value less than or equal to 1000",
      }),
    ),
  ),
  maxLevel: Schema.optionalKey(
    FiniteNumber.check(
      Schema.isGreaterThanOrEqualTo(1).annotate({
        expected: "a value greater than or equal to 1",
      }),
    ).check(
      Schema.isLessThanOrEqualTo(1000).annotate({
        expected: "a value less than or equal to 1000",
      }),
    ),
  ),
});

export type GetDashboardBattles200 = typeof GetDashboardBattles200.Type;

export const GetDashboardBattles200 = BattlesListResponseDto_Output;

export type GetUserCharacters200 = typeof GetUserCharacters200.Type;

export const GetUserCharacters200 = BattleCharactersResponseDto_Output;

export type GetBattleAnalyticsQuery = typeof GetBattleAnalyticsQuery.Type;

export const GetBattleAnalyticsQuery = Schema.Struct({
  characterId: Schema.optionalKey(Schema.String),
  world: Schema.optionalKey(Schema.String),
  period: Schema.optionalKey(
    Schema.Literals(["24h", "3d", "7d", "14d", "30d", "90d", "180d"]),
  ),
  minLevel: Schema.optionalKey(PositiveSafeInteger),
  maxLevel: Schema.optionalKey(PositiveSafeInteger),
  startDate: Schema.optionalKey(DateTimeString),
  endDate: Schema.optionalKey(DateTimeString),
  ph: Schema.optionalKey(Schema.Boolean),
  matchmaking: Schema.optionalKey(Schema.Boolean),
});

export type GetBattleAnalytics200 = typeof GetBattleAnalytics200.Type;

export const GetBattleAnalytics200 = BattleAnalyticsResponseDto_Output;

export type GetAbyssSeasonsQuery = typeof GetAbyssSeasonsQuery.Type;

export const GetAbyssSeasonsQuery = Schema.Struct({
  characterId: Schema.String,
  world: Schema.optionalKey(Schema.String),
});

export type GetAbyssSeasons200 = typeof GetAbyssSeasons200.Type;

export const GetAbyssSeasons200 = Schema.Array(AbyssSeasonResponseDto_Output);

export type GetCombatProfileQuery = typeof GetCombatProfileQuery.Type;

export const GetCombatProfileQuery = Schema.Struct({
  ...BattleAnalyticsQueryFields,
});

export type GetCombatProfile200 = typeof GetCombatProfile200.Type;

export const GetCombatProfile200 = CombatProfileResponseDto_Output;

export type GetProfessionWinRateQuery = typeof GetProfessionWinRateQuery.Type;

export const GetProfessionWinRateQuery = Schema.Struct({
  ...BattleAnalyticsQueryFields,
});

export type GetProfessionWinRate200 = typeof GetProfessionWinRate200.Type;

export const GetProfessionWinRate200 = Schema.Array(
  ProfessionWinRateResponseDto_Output,
);

export type GetHeadToHeadQuery = typeof GetHeadToHeadQuery.Type;

export const GetHeadToHeadQuery = Schema.Struct({
  ...BattleAnalyticsQueryFields,
});

export type GetHeadToHead200 = typeof GetHeadToHead200.Type;

export const GetHeadToHead200 = HeadToHeadPaginatedResponseDto_Output;

export type GetCurrentStreakQuery = typeof GetCurrentStreakQuery.Type;

export const GetCurrentStreakQuery = Schema.Struct({
  ...BattleAnalyticsQueryFields,
});

export type GetCurrentStreak200 = typeof GetCurrentStreak200.Type;

export const GetCurrentStreak200 = StreakResponseDto_Output;

export type GetBattleDurationQuery = typeof GetBattleDurationQuery.Type;

export const GetBattleDurationQuery = Schema.Struct({
  ...BattleAnalyticsQueryFields,
});

export type GetBattleDuration200 = typeof GetBattleDuration200.Type;

export const GetBattleDuration200 = BattleDurationStatsResponseDto_Output;

export type GetPhGrowthQuery = typeof GetPhGrowthQuery.Type;

export const GetPhGrowthQuery = Schema.Struct({
  ...BattleAnalyticsQueryFields,
});

export type GetPhGrowth200 = typeof GetPhGrowth200.Type;

export const GetPhGrowth200 = Schema.Array(PhGrowthDataPointResponseDto_Output);

export type GetRatingGrowthQuery = typeof GetRatingGrowthQuery.Type;

export const GetRatingGrowthQuery = Schema.Struct({
  ...BattleAnalyticsQueryFields,
});

export type GetRatingGrowth200 = typeof GetRatingGrowth200.Type;

export const GetRatingGrowth200 = Schema.Array(
  RatingGrowthDataPointResponseDto_Output,
);

export type GetRatingDeltaByOpponentQuery =
  typeof GetRatingDeltaByOpponentQuery.Type;

export const GetRatingDeltaByOpponentQuery = Schema.Struct({
  ...BattleAnalyticsQueryFields,
});

export type GetRatingDeltaByOpponent200 =
  typeof GetRatingDeltaByOpponent200.Type;

export const GetRatingDeltaByOpponent200 = Schema.Array(
  RatingDeltaByOpponentResponseDto_Output,
);

export type GetPlayerVsPlayerBattlesQuery =
  typeof GetPlayerVsPlayerBattlesQuery.Type;

export const GetPlayerVsPlayerBattlesQuery = Schema.Struct({
  ...BattleAnalyticsQueryFields,
  opponentId: Schema.String,
  excludeBattleId: Schema.optionalKey(Schema.String),
});

export type GetPlayerVsPlayerBattles200 =
  typeof GetPlayerVsPlayerBattles200.Type;

export const GetPlayerVsPlayerBattles200 =
  PlayerVsPlayerPaginatedResponseDto_Output;

export type SearchWarriorsQuery = typeof SearchWarriorsQuery.Type;

export const SearchWarriorsQuery = Schema.Struct({
  q: Schema.String,
});

export type SearchWarriors200 = typeof SearchWarriors200.Type;

export const SearchWarriors200 = BattleWarriorsSearchResponseDto_Output;

export type GetBattleTimelinePathParams =
  typeof GetBattleTimelinePathParams.Type;

export const GetBattleTimelinePathParams = Schema.Struct({
  battleId: Schema.String,
});

export type GetBattleTimeline200 = typeof GetBattleTimeline200.Type;

export const GetBattleTimeline200 = BattleTimelineResponseDto_Output;

export type GetBattlePathParams = typeof GetBattlePathParams.Type;

export const GetBattlePathParams = Schema.Struct({
  battleId: Schema.String,
});

export type GetBattle200 = typeof GetBattle200.Type;

export const GetBattle200 = BattleResponseDto_Output;

export type DeleteBattlePathParams = typeof DeleteBattlePathParams.Type;

export const DeleteBattlePathParams = Schema.Struct({
  battleId: Schema.String,
});

export type DeleteBattle200 = typeof DeleteBattle200.Type;

export const DeleteBattle200 = BattleDeletedResponseDto_Output;

export type UpdateBattlePathParams = typeof UpdateBattlePathParams.Type;

export const UpdateBattlePathParams = Schema.Struct({
  battleId: Schema.String,
});

export type UpdateBattleRequestJson = typeof UpdateBattleRequestJson.Type;

export const UpdateBattleRequestJson = UpdateBattleDto;

export type UpdateBattle200 = typeof UpdateBattle200.Type;

export const UpdateBattle200 = BattleResponseDto_Output;

export type GetBattleRawDataPathParams = typeof GetBattleRawDataPathParams.Type;

export const GetBattleRawDataPathParams = Schema.Struct({
  battleId: Schema.String,
});

export type GetBattleRawData200 = typeof GetBattleRawData200.Type;

export const GetBattleRawData200 = BattleRawResponseDto_Output;
