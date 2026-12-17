import {
  BadRequest,
  Forbidden,
  NotFound,
  ServiceUnavailable,
  Unauthorized,
} from "../errors.js";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import {
  CreateBattle201,
  CreateBattleRequestJson,
  DeleteBattle200,
  DeleteBattlePathParams,
  GetAbyssSeasons200,
  GetAbyssSeasonsQuery,
  GetBattle200,
  GetBattleAnalytics200,
  GetBattleAnalyticsQuery,
  GetBattleDuration200,
  GetBattleDurationQuery,
  GetBattlePathParams,
  GetBattleRawData200,
  GetBattleRawDataPathParams,
  GetBattleTimeline200,
  GetBattleTimelinePathParams,
  GetCombatProfile200,
  GetCombatProfileQuery,
  GetCurrentStreak200,
  GetCurrentStreakQuery,
  GetDashboardBattles200,
  GetDashboardBattlesQuery,
  GetHeadToHead200,
  GetHeadToHeadQuery,
  GetPhGrowth200,
  GetPhGrowthQuery,
  GetPlayerVsPlayerBattles200,
  GetPlayerVsPlayerBattlesQuery,
  GetProfessionWinRate200,
  GetProfessionWinRateQuery,
  GetRatingDeltaByOpponent200,
  GetRatingDeltaByOpponentQuery,
  GetRatingGrowth200,
  GetRatingGrowthQuery,
  GetUserCharacters200,
  SearchWarriors200,
  SearchWarriorsQuery,
  UpdateBattle200,
  UpdateBattlePathParams,
  UpdateBattleRequestJson,
} from "./endpoints.schemas.js";
import { BearerSecurityMiddleware } from "@lootlog/protocol/http/bearer-security";

export class BattlesGroup extends HttpApiGroup.make("battles").add(
  HttpApiEndpoint.post("createBattle", "/battles", {
    payload: CreateBattleRequestJson,
    success: CreateBattle201.pipe(HttpApiSchema.status(201)),
    error: [BadRequest, Unauthorized, ServiceUnavailable],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createBattle")
    .annotate(OpenApi.Summary, "Create a battle"),
  HttpApiEndpoint.get("getDashboardBattles", "/battles/@me", {
    query: GetDashboardBattlesQuery,
    success: GetDashboardBattles200,
    error: [BadRequest, Unauthorized],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getDashboardBattles")
    .annotate(OpenApi.Summary, "Get authenticated user battles"),
  HttpApiEndpoint.get("getUserCharacters", "/battles/@me/characters", {
    success: GetUserCharacters200,
    error: Unauthorized,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getUserCharacters")
    .annotate(OpenApi.Summary, "Get authenticated user battle characters"),
  HttpApiEndpoint.get("getBattleAnalytics", "/battles/@me/analytics", {
    query: GetBattleAnalyticsQuery,
    success: GetBattleAnalytics200,
    error: [Unauthorized, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getBattleAnalytics")
    .annotate(OpenApi.Summary, "Get authenticated user battle analytics"),
  HttpApiEndpoint.get("getAbyssSeasons", "/battles/@me/abyss/seasons", {
    query: GetAbyssSeasonsQuery,
    success: GetAbyssSeasons200,
    error: [Unauthorized, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getAbyssSeasons")
    .annotate(OpenApi.Summary, "Get authenticated user Abyss seasons"),
  HttpApiEndpoint.get(
    "getCombatProfile",
    "/battles/@me/statistics/combat-profile",
    {
      query: GetCombatProfileQuery,
      success: GetCombatProfile200,
      error: [Unauthorized, NotFound],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getCombatProfile")
    .annotate(OpenApi.Summary, "Get combat profile statistics"),
  HttpApiEndpoint.get(
    "getProfessionWinRate",
    "/battles/@me/statistics/profession-win-rate",
    {
      query: GetProfessionWinRateQuery,
      success: GetProfessionWinRate200,
      error: [Unauthorized, NotFound],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getProfessionWinRate")
    .annotate(OpenApi.Summary, "Get profession win rate statistics"),
  HttpApiEndpoint.get("getHeadToHead", "/battles/@me/statistics/head-to-head", {
    query: GetHeadToHeadQuery,
    success: GetHeadToHead200,
    error: [Unauthorized, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getHeadToHead")
    .annotate(OpenApi.Summary, "Get head-to-head statistics"),
  HttpApiEndpoint.get("getCurrentStreak", "/battles/@me/statistics/streak", {
    query: GetCurrentStreakQuery,
    success: GetCurrentStreak200,
    error: [Unauthorized, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getCurrentStreak")
    .annotate(OpenApi.Summary, "Get current battle streak statistics"),
  HttpApiEndpoint.get("getBattleDuration", "/battles/@me/statistics/duration", {
    query: GetBattleDurationQuery,
    success: GetBattleDuration200,
    error: [Unauthorized, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getBattleDuration")
    .annotate(OpenApi.Summary, "Get battle duration statistics"),
  HttpApiEndpoint.get("getPhGrowth", "/battles/@me/statistics/ph-growth", {
    query: GetPhGrowthQuery,
    success: GetPhGrowth200,
    error: [Unauthorized, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getPhGrowth")
    .annotate(OpenApi.Summary, "Get PH growth statistics"),
  HttpApiEndpoint.get(
    "getRatingGrowth",
    "/battles/@me/statistics/rating-growth",
    {
      query: GetRatingGrowthQuery,
      success: GetRatingGrowth200,
      error: [Unauthorized, NotFound],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getRatingGrowth")
    .annotate(OpenApi.Summary, "Get rating growth statistics"),
  HttpApiEndpoint.get(
    "getRatingDeltaByOpponent",
    "/battles/@me/statistics/rating-delta-by-opponent",
    {
      query: GetRatingDeltaByOpponentQuery,
      success: GetRatingDeltaByOpponent200,
      error: [Unauthorized, NotFound],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getRatingDeltaByOpponent")
    .annotate(OpenApi.Summary, "Get rating delta by opponent statistics"),
  HttpApiEndpoint.get(
    "getPlayerVsPlayerBattles",
    "/battles/@me/statistics/player-vs-player",
    {
      query: GetPlayerVsPlayerBattlesQuery,
      success: GetPlayerVsPlayerBattles200,
      error: [Unauthorized, NotFound],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getPlayerVsPlayerBattles")
    .annotate(OpenApi.Summary, "Get player-vs-player battles"),
  HttpApiEndpoint.get("searchWarriors", "/battles/@me/warriors/search", {
    query: SearchWarriorsQuery,
    success: SearchWarriors200,
    error: Unauthorized,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "searchWarriors")
    .annotate(OpenApi.Summary, "Search warriors for authenticated user"),
  HttpApiEndpoint.get("getBattleTimeline", "/battles/:battleId/timeline", {
    params: GetBattleTimelinePathParams,
    success: GetBattleTimeline200,
    error: [Unauthorized, Forbidden, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getBattleTimeline")
    .annotate(OpenApi.Summary, "Get computed battle timeline"),
  HttpApiEndpoint.get("getBattle", "/battles/:battleId", {
    params: GetBattlePathParams,
    success: GetBattle200,
    error: [Unauthorized, Forbidden, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getBattle")
    .annotate(OpenApi.Summary, "Get a battle"),
  HttpApiEndpoint.delete("deleteBattle", "/battles/:battleId", {
    params: DeleteBattlePathParams,
    success: DeleteBattle200,
    error: [Unauthorized, Forbidden, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteBattle")
    .annotate(OpenApi.Summary, "Delete a battle"),
  HttpApiEndpoint.patch("updateBattle", "/battles/:battleId", {
    params: UpdateBattlePathParams,
    payload: UpdateBattleRequestJson,
    success: UpdateBattle200,
    error: [Unauthorized, Forbidden, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateBattle")
    .annotate(OpenApi.Summary, "Update battle visibility"),
  HttpApiEndpoint.get("getBattleRawData", "/battles/:battleId/raw", {
    params: GetBattleRawDataPathParams,
    success: GetBattleRawData200,
    error: [Unauthorized, Forbidden, NotFound],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getBattleRawData")
    .annotate(OpenApi.Summary, "Get raw battle payload"),
) {}
