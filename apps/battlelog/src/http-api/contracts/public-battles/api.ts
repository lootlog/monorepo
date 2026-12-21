import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api";
import { NotFound } from "../errors.js";
import {
  BattlePathParams,
  BattleRawResponseDto,
  BattleTimelineResponseDto,
  BattleResponseDto,
} from "../shared.js";

export class PublicBattlesGroup extends HttpApiGroup.make("public-battles").add(
  HttpApiEndpoint.get("getPublicBattle", "/battles/public/:battleId", {
    params: BattlePathParams,
    success: BattleResponseDto,
    error: NotFound,
  })
    .annotate(OpenApi.Identifier, "getPublicBattle")
    .annotate(OpenApi.Summary, "Get a public battle"),
  HttpApiEndpoint.get("getPublicBattleRaw", "/battles/public/:battleId/raw", {
    params: BattlePathParams,
    success: BattleRawResponseDto,
    error: NotFound,
  })
    .annotate(OpenApi.Identifier, "getPublicBattleRaw")
    .annotate(OpenApi.Summary, "Get raw payload for a public battle"),
  HttpApiEndpoint.get(
    "getPublicBattleTimeline",
    "/battles/public/:battleId/timeline",
    {
      params: BattlePathParams,
      success: BattleTimelineResponseDto,
      error: NotFound,
    },
  )
    .annotate(OpenApi.Identifier, "getPublicBattleTimeline")
    .annotate(OpenApi.Summary, "Get computed timeline for a public battle"),
) {}
