import { PngCard } from "#src/contracts/shared";
import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import {
  PublicWrappedPath,
  PublicWrappedResponse,
} from "#src/contracts/loots/wrapped-schemas";

export class PublicWrappedGroup extends HttpApiGroup.make("public-wrapped").add(
  HttpApiEndpoint.get("getSharedWrapped", "/public/wrapped/:token", {
    params: PublicWrappedPath,
    success: PublicWrappedResponse,
    error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
  })
    .annotate(OpenApi.Identifier, "getSharedWrapped")
    .annotate(OpenApi.Summary, "Get a shared year in review")
    .annotate(
      OpenApi.Description,
      "The year in review its owner shared, read by share token without signing in. It names no Organization and carries no User, account or character identifier.",
    ),
  HttpApiEndpoint.get(
    "getSharedWrappedCard",
    "/public/wrapped/:token/card.png",
    {
      params: PublicWrappedPath,
      success: PngCard,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .annotate(OpenApi.Identifier, "getSharedWrappedCard")
    .annotate(OpenApi.Summary, "Get the card image of a shared year in review")
    .annotate(
      OpenApi.Description,
      "A 1200x630 PNG with the headline figures of a shared year in review, used as its link preview image.",
    ),
) {}
