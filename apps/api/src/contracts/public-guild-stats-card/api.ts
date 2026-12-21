import { apiGroup, httpErrors } from "#src/contracts/api-shared";
import { PngCard } from "#src/contracts/shared";
import { HttpApiEndpoint, OpenApi } from "effect/http-api";
import { PublicStatsCardOrganizationPath } from "./schemas.js";

export class PublicGuildStatsCardGroup extends apiGroup(
  "public-guild-stats-card",
).add(
  HttpApiEndpoint.get(
    "getPublicGuildStatsCard",
    "/public/guilds/:guildId/stats-card.png",
    {
      params: PublicStatsCardOrganizationPath,
      success: PngCard,
      error: httpErrors(404),
    },
  )
    .annotate(OpenApi.Summary, "Get public guild loot stats card")
    .annotate(
      OpenApi.Description,
      "A PNG image with lightweight loot statistics.",
    ),
) {}
