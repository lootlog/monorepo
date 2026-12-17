import { SearchUnavailable } from "@lootlog/meilisearch/search-unavailable";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { SearchPlayers200, SearchPlayersQuery } from "./schemas.js";

export class PlayersGroup extends HttpApiGroup.make("Players").add(
  HttpApiEndpoint.get("searchPlayers", "/players", {
    error: SearchUnavailable.pipe(HttpApiSchema.status(503)),
    query: SearchPlayersQuery,
    success: SearchPlayers200,
  })
    .annotate(OpenApi.Identifier, "searchPlayers")
    .annotate(OpenApi.Summary, "Search players by name"),
) {}
