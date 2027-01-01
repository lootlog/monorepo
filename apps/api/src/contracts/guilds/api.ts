import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import { GuildSummary } from "#src/contracts/shared";
import {
  GuildAnnouncementResponse,
  GuildPath,
  DiscordGuildSyncStateResponse,
  UpdateGuildAnnouncementRequest,
  GuildCapabilitiesResponse,
  ManageableGuildsResponse,
  GuildWorldsResponse,
  UpdateGuildConfigRequest,
} from "./schemas.js";

export class GuildsGroup extends apiGroup("guilds")
  .add(
    HttpApiEndpoint.get("getManageableUserGuilds", "/guilds/@me/manageable", {
      success: ManageableGuildsResponse,
    })
      .annotate(OpenApi.Summary, "Get manageable user guilds")
      .annotate(
        OpenApi.Description,
        "Retrieve guilds where the authenticated user has Discord administrator permissions",
      ),
    HttpApiEndpoint.get("getGuildById", "/guilds/:guildId", {
      params: GuildPath,
      success: GuildSummary,
      error: httpErrors(403, 404),
    }).annotate(OpenApi.Summary, "Get guild by ID"),
    HttpApiEndpoint.patch("updateGuildConfig", "/guilds/:guildId/config", {
      params: GuildPath,
      payload: UpdateGuildConfigRequest,
      success: GuildSummary,
      error: httpErrors(400, 403, 404, 409),
    }),
    HttpApiEndpoint.get("getWorldsByGuildId", "/guilds/:guildId/worlds", {
      params: GuildPath,
      success: GuildWorldsResponse,
      error: httpErrors(403, 404),
    }).annotate(OpenApi.Summary, "Get guild worlds"),
    HttpApiEndpoint.get("getGuildPermissions", "/guilds/:guildId/permissions", {
      params: GuildPath,
      success: GuildCapabilitiesResponse,
      error: httpErrors(403, 404),
    })
      .annotate(OpenApi.Summary, "Get guild permissions")
      .annotate(OpenApi.Description, "Resolved for the current member."),
    HttpApiEndpoint.get(
      "getGuildDiscordSyncStatus",
      "/guilds/:guildId/discord-sync",
      {
        params: GuildPath,
        success: DiscordGuildSyncStateResponse,
        error: httpErrors(403, 404),
      },
    ).annotate(OpenApi.Summary, "Get guild Discord sync status"),
    HttpApiEndpoint.post(
      "refreshGuildDiscordSync",
      "/guilds/:guildId/discord-sync/refresh",
      {
        params: GuildPath,
        success: DiscordGuildSyncStateResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(403, 404, 429),
      },
    ).annotate(OpenApi.Summary, "Refresh guild Discord sync"),
    HttpApiEndpoint.get(
      "getGuildAnnouncement",
      "/guilds/:guildId/announcement",
      {
        params: GuildPath,
        success: GuildAnnouncementResponse,
        error: httpErrors(401, 403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Get the guild announcement")
      .annotate(
        OpenApi.Description,
        "Returns the announcement the guild's administrators show to its members in game, or null when none is set.",
      ),
    HttpApiEndpoint.put(
      "updateGuildAnnouncement",
      "/guilds/:guildId/announcement",
      {
        params: GuildPath,
        payload: UpdateGuildAnnouncementRequest,
        success: GuildAnnouncementResponse,
        error: httpErrors(400, 401, 403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Set or clear the guild announcement")
      .annotate(
        OpenApi.Description,
        "Replaces the guild announcement; a null text removes it. Requires the administrator capability.",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
