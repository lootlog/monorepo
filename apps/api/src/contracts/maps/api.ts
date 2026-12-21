import { apiGroup } from "#src/contracts/api-shared";
import { HttpApiEndpoint, OpenApi } from "effect/http-api";
import { GameMapsResponse } from "./schemas.js";

export class MapsGroup extends apiGroup("maps").add(
  HttpApiEndpoint.get("getMaps", "/maps", {
    success: GameMapsResponse,
  })
    .annotate(OpenApi.Summary, "Get all game maps")
    .annotate(OpenApi.Description, "Cached for one hour."),
) {}
