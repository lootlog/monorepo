import { Schema } from "effect";

import { apiGroup, BearerSecurityMiddleware } from "#src/contracts/api-shared";

import { HttpApiSchema, HttpApiEndpoint, OpenApi } from "effect/http-api";
import {
  GameMapsResponse,
  WorldMapObservation,
  WorldMapSnapshot,
  WorldAtlasArea,
} from "./schemas.js";

export class MapsGroup extends apiGroup("maps").add(
  HttpApiEndpoint.get("getWorldAtlas", "/maps/atlas", {
    success: Schema.Array(WorldAtlasArea),
  }).annotate(
    OpenApi.Summary,
    "Read public map dimensions and exits without NPC or player data",
  ),
  HttpApiEndpoint.get("getWorldMap", "/maps/world", {
    query: Schema.Struct({
      npcName: Schema.optionalKey(
        Schema.NonEmptyString.check(Schema.isMaxLength(160)),
      ),
      ids: Schema.optionalKey(
        Schema.String.check(
          Schema.isMaxLength(3000),
          Schema.isPattern(/^\d{1,9}(?:,\d{1,9})*$/u),
        ),
      ),
    }),
    success: Schema.Array(WorldMapSnapshot),
  }).annotate(OpenApi.Summary, "Read public map geometry and spawn points"),
  HttpApiEndpoint.post("reportWorldMap", "/maps/world", {
    payload: WorldMapObservation,
    success: HttpApiSchema.Empty(200),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(
      OpenApi.Summary,
      "Report public map geometry for corroboration by independent users",
    ),
  HttpApiEndpoint.get("getMaps", "/maps", {
    success: GameMapsResponse,
  })
    .annotate(OpenApi.Summary, "Get all game maps")
    .annotate(OpenApi.Description, "Cached for one hour."),
) {}
