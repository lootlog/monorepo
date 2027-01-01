import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, OpenApi } from "effect/http-api";
import { RefreshStatsCardResponse, StatsCardGuildPath } from "./schemas.js";

export class GuildStatsCardGroup extends apiGroup("guild-stats-card")
  .add(
    HttpApiEndpoint.post(
      "refreshGuildStatsCard",
      "/guilds/:guildId/stats-card/refresh",
      {
        params: StatsCardGuildPath,
        success: RefreshStatsCardResponse,
        error: httpErrors(404, 429),
      },
    )
      .annotate(OpenApi.Summary, "Refresh public guild stats card")
      .annotate(OpenApi.Description, "Regenerates the cached PNG."),
  )
  .middleware(BearerSecurityMiddleware) {}
