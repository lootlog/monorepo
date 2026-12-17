import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api";
import { GameMapsResponse } from "./schemas.js";

export class MapsGroup extends HttpApiGroup.make("maps").add(
  HttpApiEndpoint.get("getMaps", "/maps", {
    success: GameMapsResponse,
  })
    .annotate(OpenApi.Identifier, "getMaps")
    .annotate(OpenApi.Summary, "Get all game maps")
    .annotate(OpenApi.Description, "Cached for one hour."),
) {}
