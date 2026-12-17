import { PngCard } from "#src/contracts/shared";
import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { PublicStatsCardOrganizationPath } from "./schemas.js";

export class PublicGuildStatsCardGroup extends HttpApiGroup.make(
  "public-guild-stats-card",
).add(
  HttpApiEndpoint.get(
    "PublicGuildStatsCardControllerGetStatsCard",
    "/public/guilds/:guildId/stats-card.png",
    {
      params: PublicStatsCardOrganizationPath,
      success: PngCard,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .annotate(OpenApi.Identifier, "PublicGuildStatsCardController_getStatsCard")
    .annotate(OpenApi.Summary, "Get public guild loot stats card")
    .annotate(
      OpenApi.Description,
      "A PNG image with lightweight loot statistics.",
    ),
) {}
