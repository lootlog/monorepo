import { applicationErrorHttpResponse } from "@lootlog/protocol/http/errors";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { forwardedCatalogCaller } from "#src/shared/catalog-caller";
import { CatalogApi } from "../catalog-api.js";
import { CatalogOperations } from "../catalog-operations.js";

export const ClassificationHandlers = HttpApiBuilder.group(
  CatalogApi,
  "CatalogClassification",
  (handlers) =>
    handlers.handle(
      "CatalogClassificationControllerUpdateItem",
      ({ params, payload }) =>
        Effect.gen(function* () {
          const caller = yield* forwardedCatalogCaller;
          const operations = yield* CatalogOperations;

          return yield* operations.updateItemClassification(
            caller,
            params,
            payload,
          );
        }).pipe(Effect.catch(applicationErrorHttpResponse)),
    ),
);
