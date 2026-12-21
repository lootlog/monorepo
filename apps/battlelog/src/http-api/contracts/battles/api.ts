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
import { Schema } from "effect";
import {
  BattlePathParams,
  BattleRawResponseDto,
  BattleResponseDto,
  BattleTimelineResponseDto,
} from "../shared.js";
import {
  BattleCreatedResponseDto,
  CreateBattleDto,
} from "./creation.schemas.js";
import {
  BattleCharactersResponseDto,
  BattlesListResponseDto,
} from "./catalog.schemas.js";
import {
  AbyssSeasonResponseDto,
  BattleRecordsResponseDto,
  BattleWarriorsSearchResponseDto,
  CombatProfileResponseDto,
  HeadToHeadPaginatedResponseDto,
  PhGrowthDayResponseDto,
  PlayerVsPlayerPaginatedResponseDto,
  ProfessionWinRateResponseDto,
  RatingGrowthDayResponseDto,
} from "./analytics.schemas.js";
import { UpdateBattleSchema } from "#src/battles/catalog/update-battle";
import { QueryBattlesSchema } from "#src/battles/catalog/query-battles";
import {
  QueryBattleStatisticsSchema,
  QueryHeadToHeadSchema,
  QueryAbyssSeasonsSchema,
  QueryPlayerVsPlayerSchema,
} from "#src/battles/analytics/query-battle-statistics";

import { BearerSecurityMiddleware } from "@lootlog/protocol/http/bearer-security";

export class BattlesGroup extends HttpApiGroup.make("battles")
  .add(
    HttpApiEndpoint.post("createBattle", "/battles", {
      payload: CreateBattleDto,
      success: BattleCreatedResponseDto.pipe(HttpApiSchema.status(201)),
      error: [BadRequest, Unauthorized, ServiceUnavailable],
    })
      .annotate(OpenApi.Identifier, "createBattle")
      .annotate(OpenApi.Summary, "Create a battle"),
    HttpApiEndpoint.get("getDashboardBattles", "/battles/@me", {
      query: QueryBattlesSchema,
      success: BattlesListResponseDto,
      error: [BadRequest, Unauthorized],
    })
      .annotate(OpenApi.Identifier, "getDashboardBattles")
      .annotate(OpenApi.Summary, "Get authenticated user battles"),
    HttpApiEndpoint.get("getUserCharacters", "/battles/@me/characters", {
      success: BattleCharactersResponseDto,
      error: Unauthorized,
    })
      .annotate(OpenApi.Identifier, "getUserCharacters")
      .annotate(OpenApi.Summary, "Get authenticated user battle characters"),
    HttpApiEndpoint.get("getAbyssSeasons", "/battles/@me/abyss/seasons", {
      query: QueryAbyssSeasonsSchema,
      success: Schema.Array(AbyssSeasonResponseDto),
      error: [Unauthorized, NotFound],
    })
      .annotate(OpenApi.Identifier, "getAbyssSeasons")
      .annotate(OpenApi.Summary, "Get authenticated user Abyss seasons"),
    HttpApiEndpoint.get(
      "getCombatProfile",
      "/battles/@me/statistics/combat-profile",
      {
        query: QueryBattleStatisticsSchema,
        success: CombatProfileResponseDto,
        error: [Unauthorized, NotFound],
      },
    )
      .annotate(OpenApi.Identifier, "getCombatProfile")
      .annotate(OpenApi.Summary, "Get the combat profile summary"),
    HttpApiEndpoint.get(
      "getProfessionWinRate",
      "/battles/@me/statistics/profession-win-rate",
      {
        query: QueryBattleStatisticsSchema,
        success: Schema.Array(ProfessionWinRateResponseDto),
        error: [Unauthorized, NotFound],
      },
    )
      .annotate(OpenApi.Identifier, "getProfessionWinRate")
      .annotate(OpenApi.Summary, "Get profession win rate statistics"),
    HttpApiEndpoint.get(
      "getHeadToHead",
      "/battles/@me/statistics/head-to-head",
      {
        query: QueryHeadToHeadSchema,
        success: HeadToHeadPaginatedResponseDto,
        error: [Unauthorized, NotFound],
      },
    )
      .annotate(OpenApi.Identifier, "getHeadToHead")
      .annotate(OpenApi.Summary, "Get head-to-head statistics"),
    HttpApiEndpoint.get("getBattleRecords", "/battles/@me/statistics/records", {
      query: QueryBattleStatisticsSchema,
      success: BattleRecordsResponseDto,
      error: [Unauthorized, NotFound],
    })
      .annotate(OpenApi.Identifier, "getBattleRecords")
      .annotate(OpenApi.Summary, "Get battle streaks and duration records"),
    HttpApiEndpoint.get("getPhGrowth", "/battles/@me/statistics/ph-growth", {
      query: QueryBattleStatisticsSchema,
      success: Schema.Array(PhGrowthDayResponseDto),
      error: [Unauthorized, NotFound],
    })
      .annotate(OpenApi.Identifier, "getPhGrowth")
      .annotate(
        OpenApi.Summary,
        "Get PH gains in battle order by calendar day in Europe/Warsaw",
      ),
    HttpApiEndpoint.get(
      "getRatingGrowth",
      "/battles/@me/statistics/rating-growth",
      {
        query: QueryBattleStatisticsSchema,
        success: Schema.Array(RatingGrowthDayResponseDto),
        error: [Unauthorized, NotFound],
      },
    )
      .annotate(OpenApi.Identifier, "getRatingGrowth")
      .annotate(
        OpenApi.Summary,
        "Get ratings and matching deltas in battle order by calendar day in Europe/Warsaw",
      ),
    HttpApiEndpoint.get(
      "getPlayerVsPlayerBattles",
      "/battles/@me/statistics/player-vs-player",
      {
        query: QueryPlayerVsPlayerSchema,
        success: PlayerVsPlayerPaginatedResponseDto,
        error: [Unauthorized, NotFound],
      },
    )
      .annotate(OpenApi.Identifier, "getPlayerVsPlayerBattles")
      .annotate(OpenApi.Summary, "Get player-vs-player battles"),
    HttpApiEndpoint.get("searchWarriors", "/battles/@me/warriors/search", {
      query: Schema.Struct({ q: Schema.String }),
      success: BattleWarriorsSearchResponseDto,
      error: Unauthorized,
    })
      .annotate(OpenApi.Identifier, "searchWarriors")
      .annotate(OpenApi.Summary, "Search warriors for authenticated user"),
    HttpApiEndpoint.get("getBattleTimeline", "/battles/:battleId/timeline", {
      params: BattlePathParams,
      success: BattleTimelineResponseDto,
      error: [Unauthorized, Forbidden, NotFound],
    })
      .annotate(OpenApi.Identifier, "getBattleTimeline")
      .annotate(OpenApi.Summary, "Get computed battle timeline"),
    HttpApiEndpoint.get("getBattle", "/battles/:battleId", {
      params: BattlePathParams,
      success: BattleResponseDto,
      error: [Unauthorized, Forbidden, NotFound],
    })
      .annotate(OpenApi.Identifier, "getBattle")
      .annotate(OpenApi.Summary, "Get a battle"),
    HttpApiEndpoint.delete("deleteBattle", "/battles/:battleId", {
      params: BattlePathParams,
      success: HttpApiSchema.NoContent,
      error: [Unauthorized, Forbidden, NotFound],
    })
      .annotate(OpenApi.Identifier, "deleteBattle")
      .annotate(OpenApi.Summary, "Delete a battle"),
    HttpApiEndpoint.patch("updateBattle", "/battles/:battleId", {
      params: BattlePathParams,
      payload: UpdateBattleSchema,
      success: UpdateBattleSchema,
      error: [Unauthorized, Forbidden, NotFound],
    })
      .annotate(OpenApi.Identifier, "updateBattle")
      .annotate(OpenApi.Summary, "Update battle visibility"),
    HttpApiEndpoint.get("getBattleRawData", "/battles/:battleId/raw", {
      params: BattlePathParams,
      success: BattleRawResponseDto,
      error: [Unauthorized, Forbidden, NotFound],
    })
      .annotate(OpenApi.Identifier, "getBattleRawData")
      .annotate(OpenApi.Summary, "Get raw battle payload"),
  )
  .middleware(BearerSecurityMiddleware) {}
