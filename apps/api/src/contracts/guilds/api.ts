import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import { OrganizationSummary } from "#src/contracts/shared";
import {
  OrganizationAnnouncementResponse,
  OrganizationPath,
  DiscordGuildSyncStateResponse,
  UpdateOrganizationAnnouncementRequest,
  OrganizationCapabilitiesResponse,
  ManageableOrganizationsResponse,
  OrganizationWorldsResponse,
  UpdateOrganizationConfigRequest,
} from "./schemas.js";

export class GuildsGroup extends apiGroup("guilds")
  .add(
    HttpApiEndpoint.get("getManageableUserGuilds", "/guilds/@me/manageable", {
      success: ManageableOrganizationsResponse,
    })
      .annotate(OpenApi.Summary, "Get manageable user guilds")
      .annotate(
        OpenApi.Description,
        "Retrieve guilds where the authenticated user has Discord administrator permissions",
      ),
    HttpApiEndpoint.get("getGuildById", "/guilds/:guildId", {
      params: OrganizationPath,
      success: OrganizationSummary,
      error: httpErrors(403, 404),
    }).annotate(OpenApi.Summary, "Get guild by ID"),
    HttpApiEndpoint.patch("updateGuildConfig", "/guilds/:guildId/config", {
      params: OrganizationPath,
      payload: UpdateOrganizationConfigRequest,
      success: OrganizationSummary,
      error: httpErrors(400, 403, 404, 409),
    }),
    HttpApiEndpoint.get("getWorldsByGuildId", "/guilds/:guildId/worlds", {
      params: OrganizationPath,
      success: OrganizationWorldsResponse,
      error: httpErrors(403, 404),
    }).annotate(OpenApi.Summary, "Get guild worlds"),
    HttpApiEndpoint.get("getGuildPermissions", "/guilds/:guildId/permissions", {
      params: OrganizationPath,
      success: OrganizationCapabilitiesResponse,
      error: httpErrors(403, 404),
    })
      .annotate(OpenApi.Summary, "Get guild permissions")
      .annotate(OpenApi.Description, "Resolved for the current member."),
    HttpApiEndpoint.get(
      "getGuildDiscordSyncStatus",
      "/guilds/:guildId/discord-sync",
      {
        params: OrganizationPath,
        success: DiscordGuildSyncStateResponse,
        error: httpErrors(403, 404),
      },
    ).annotate(OpenApi.Summary, "Get guild Discord sync status"),
    HttpApiEndpoint.post(
      "refreshGuildDiscordSync",
      "/guilds/:guildId/discord-sync/refresh",
      {
        params: OrganizationPath,
        success: DiscordGuildSyncStateResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(403, 404, 429),
      },
    ).annotate(OpenApi.Summary, "Refresh guild Discord sync"),
    HttpApiEndpoint.get(
      "getGuildAnnouncement",
      "/guilds/:guildId/announcement",
      {
        params: OrganizationPath,
        success: OrganizationAnnouncementResponse,
        error: httpErrors(401, 403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Get the organization announcement")
      .annotate(
        OpenApi.Description,
        "Returns the announcement the organization's administrators show to its members in game, or null when none is set.",
      ),
    HttpApiEndpoint.put(
      "updateGuildAnnouncement",
      "/guilds/:guildId/announcement",
      {
        params: OrganizationPath,
        payload: UpdateOrganizationAnnouncementRequest,
        success: OrganizationAnnouncementResponse,
        error: httpErrors(400, 401, 403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Set or clear the organization announcement")
      .annotate(
        OpenApi.Description,
        "Replaces the organization announcement; a null text removes it. Requires the administrator capability.",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
