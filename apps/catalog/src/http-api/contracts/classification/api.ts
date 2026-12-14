import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import {
  CatalogItemClassificationDto_Output,
  CatalogItemClassificationParams,
  UpdateCatalogItemClassificationRequest,
} from "./schemas.js";

export class CatalogClassificationGroup extends HttpApiGroup.make(
  "CatalogClassification",
).add(
  HttpApiEndpoint.put(
    "CatalogClassificationControllerUpdateItem",
    "/catalog/items/:gameVersion/:itemId/classification",
    {
      params: CatalogItemClassificationParams,
      payload: UpdateCatalogItemClassificationRequest,
      success: CatalogItemClassificationDto_Output,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(401)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .annotate(OpenApi.Identifier, "CatalogClassificationController_updateItem")
    .annotate(OpenApi.Summary, "Classify a catalog item")
    .annotate(
      OpenApi.Description,
      "Set whether an item comes from an event and whether players can no longer get it, and list it that way at once; catalog moderators only.",
    ),
) {}
