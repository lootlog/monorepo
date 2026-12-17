import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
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

export class GuildsGroup extends HttpApiGroup.make("guilds").add(
  HttpApiEndpoint.get("getManageableUserGuilds", "/guilds/@me/manageable", {
    success: ManageableOrganizationsResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getManageableUserGuilds")
    .annotate(OpenApi.Summary, "Get manageable user guilds")
    .annotate(
      OpenApi.Description,
      "Retrieve guilds where the authenticated user has Discord administrator permissions",
    ),
  HttpApiEndpoint.get("getGuildById", "/guilds/:guildId", {
    params: OrganizationPath,
    success: OrganizationSummary,
    error: [
      HttpErrorResponse.pipe(HttpApiSchema.status(403)),
      HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    ],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildById")
    .annotate(OpenApi.Summary, "Get guild by ID"),
  HttpApiEndpoint.patch("updateGuildConfig", "/guilds/:guildId/config", {
    params: OrganizationPath,
    payload: UpdateOrganizationConfigRequest,
    success: OrganizationSummary,
    error: [400, 403, 404, 409].map((status) =>
      HttpErrorResponse.pipe(HttpApiSchema.status(status)),
    ),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateGuildConfig"),
  HttpApiEndpoint.get("getWorldsByGuildId", "/guilds/:guildId/worlds", {
    params: OrganizationPath,
    success: OrganizationWorldsResponse,
    error: [403, 404].map((status) =>
      HttpErrorResponse.pipe(HttpApiSchema.status(status)),
    ),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getWorldsByGuildId")
    .annotate(OpenApi.Summary, "Get guild worlds"),
  HttpApiEndpoint.get("getGuildPermissions", "/guilds/:guildId/permissions", {
    params: OrganizationPath,
    success: OrganizationCapabilitiesResponse,
    error: [
      HttpErrorResponse.pipe(HttpApiSchema.status(403)),
      HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    ],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildPermissions")
    .annotate(OpenApi.Summary, "Get guild permissions")
    .annotate(OpenApi.Description, "Resolved for the current member."),
  HttpApiEndpoint.get(
    "getGuildDiscordSyncStatus",
    "/guilds/:guildId/discord-sync",
    {
      params: OrganizationPath,
      success: DiscordGuildSyncStateResponse,
      error: [403, 404].map((status) =>
        HttpErrorResponse.pipe(HttpApiSchema.status(status)),
      ),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildDiscordSyncStatus")
    .annotate(OpenApi.Summary, "Get guild Discord sync status"),
  HttpApiEndpoint.post(
    "refreshGuildDiscordSync",
    "/guilds/:guildId/discord-sync/refresh",
    {
      params: OrganizationPath,
      success: DiscordGuildSyncStateResponse.pipe(HttpApiSchema.status(201)),
      error: [403, 404, 429].map((status) =>
        HttpErrorResponse.pipe(HttpApiSchema.status(status)),
      ),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "refreshGuildDiscordSync")
    .annotate(OpenApi.Summary, "Refresh guild Discord sync"),
  HttpApiEndpoint.get("getGuildAnnouncement", "/guilds/:guildId/announcement", {
    params: OrganizationPath,
    success: OrganizationAnnouncementResponse,
    error: [401, 403, 404].map((status) =>
      HttpErrorResponse.pipe(HttpApiSchema.status(status)),
    ),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildAnnouncement")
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
      error: [400, 401, 403, 404].map((status) =>
        HttpErrorResponse.pipe(HttpApiSchema.status(status)),
      ),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateGuildAnnouncement")
    .annotate(OpenApi.Summary, "Set or clear the organization announcement")
    .annotate(
      OpenApi.Description,
      "Replaces the organization announcement; a null text removes it. Requires the administrator capability.",
    ),
) {}
