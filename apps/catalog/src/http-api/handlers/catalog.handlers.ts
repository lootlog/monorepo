import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { CatalogApi } from "../catalog-api.js";
import { CatalogOperations } from "../catalog-operations.js";
import { runSearchOperation } from "@lootlog/meilisearch/search-unavailable";

export const CatalogHandlers = HttpApiBuilder.group(
  CatalogApi,
  "Catalog",
  (handlers) =>
    handlers
      .handle("getItems", ({ query }) =>
        Effect.flatMap(CatalogOperations, (catalog) =>
          runSearchOperation(catalog.catalogItems(query)),
        ),
      )
      .handle("getNpcs", ({ query }) =>
        Effect.flatMap(CatalogOperations, (catalog) =>
          runSearchOperation(catalog.catalogNpcs(query)),
        ),
      )
      .handle("getEvents", ({ query }) =>
        Effect.flatMap(CatalogOperations, (catalog) =>
          runSearchOperation(catalog.catalogEvents(query)),
        ),
      )
      .handle("getCatalogIndex", ({ query }) =>
        Effect.flatMap(CatalogOperations, (catalog) =>
          runSearchOperation(catalog.catalogIndex(query)),
        ),
      ),
);
