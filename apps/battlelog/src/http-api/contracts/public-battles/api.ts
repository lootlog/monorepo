import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api";
import { NotFound } from "../errors.js";
import {
  GetPublicBattle200,
  GetPublicBattlePathParams,
  GetPublicBattleRaw200,
  GetPublicBattleRawPathParams,
  GetPublicBattleTimeline200,
  GetPublicBattleTimelinePathParams,
} from "./schemas.js";

export class PublicBattlesGroup extends HttpApiGroup.make("public-battles").add(
  HttpApiEndpoint.get("getPublicBattle", "/battles/public/:battleId", {
    params: GetPublicBattlePathParams,
    success: GetPublicBattle200,
    error: NotFound,
  })
    .annotate(OpenApi.Identifier, "getPublicBattle")
    .annotate(OpenApi.Summary, "Get a public battle"),
  HttpApiEndpoint.get("getPublicBattleRaw", "/battles/public/:battleId/raw", {
    params: GetPublicBattleRawPathParams,
    success: GetPublicBattleRaw200,
    error: NotFound,
  })
    .annotate(OpenApi.Identifier, "getPublicBattleRaw")
    .annotate(OpenApi.Summary, "Get raw payload for a public battle"),
  HttpApiEndpoint.get(
    "getPublicBattleTimeline",
    "/battles/public/:battleId/timeline",
    {
      params: GetPublicBattleTimelinePathParams,
      success: GetPublicBattleTimeline200,
      error: NotFound,
    },
  )
    .annotate(OpenApi.Identifier, "getPublicBattleTimeline")
    .annotate(OpenApi.Summary, "Get computed timeline for a public battle"),
) {}
