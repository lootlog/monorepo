import { SearchUnavailable } from "@lootlog/meilisearch/search-unavailable";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import {
  GetEventsQuery,
  GetCatalogIndexQuery,
  GetItemsQuery,
  GetNpcsQuery,
  CatalogEventsResponseDto,
  CatalogIndexResponseDto,
  CatalogItemsResponseDto,
  CatalogNpcsResponseDto,
} from "./schemas.js";

export class CatalogGroup extends HttpApiGroup.make("Catalog")
  .add(
    HttpApiEndpoint.get("getItems", "/catalog/items", {
      error: SearchUnavailable.pipe(HttpApiSchema.status(503)),
      query: GetItemsQuery,
      success: CatalogItemsResponseDto,
    })
      .annotate(OpenApi.Identifier, "getItems")
      .annotate(OpenApi.Summary, "List items in the public catalog"),
  )
  .add(
    HttpApiEndpoint.get("getNpcs", "/catalog/npcs", {
      error: SearchUnavailable.pipe(HttpApiSchema.status(503)),
      query: GetNpcsQuery,
      success: CatalogNpcsResponseDto,
    })
      .annotate(OpenApi.Identifier, "getNpcs")
      .annotate(OpenApi.Summary, "List NPCs in the public catalog"),
  )
  .add(
    HttpApiEndpoint.get("getEvents", "/catalog/events", {
      error: SearchUnavailable.pipe(HttpApiSchema.status(503)),
      query: GetEventsQuery,
      success: CatalogEventsResponseDto,
    })
      .annotate(OpenApi.Identifier, "getEvents")
      .annotate(OpenApi.Summary, "List events in the public catalog"),
  )
  .add(
    HttpApiEndpoint.get("getCatalogIndex", "/catalog/index", {
      error: SearchUnavailable.pipe(HttpApiSchema.status(503)),
      query: GetCatalogIndexQuery,
      success: CatalogIndexResponseDto,
    })
      .annotate(OpenApi.Identifier, "getCatalogIndex")
      .annotate(
        OpenApi.Summary,
        "List every item and NPC in the public catalog",
      ),
  ) {}
