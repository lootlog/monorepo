import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api";
import {
  DeleteActivityLog200,
  DeleteActivityLogPathParams,
  ListGuildActivityLogs200,
  ListGuildActivityLogsPathParams,
  ListGuildActivityLogsQuery,
  GetActivityLog200,
  GetActivityLogPathParams,
  GetMemberActivityStats200,
  GetMemberActivityStatsPathParams,
  SuggestActorNames200,
  SuggestActorNamesPathParams,
  SuggestActorNamesQuery,
  SuggestClanNames200,
  SuggestClanNamesPathParams,
  SuggestClanNamesQuery,
  SuggestWorlds200,
  SuggestWorldsPathParams,
  SuggestWorldsQuery,
} from "./schemas.js";
import { BearerSecurityMiddleware } from "@lootlog/protocol/http/bearer-security";
import {
  AuthorizationUnavailable,
  Forbidden,
  NotFound,
  Unauthorized,
} from "../shared.js";

export class GuildsGroup extends HttpApiGroup.make("guilds").add(
  HttpApiEndpoint.get(
    "listGuildActivityLogs",
    "/guilds/:guildId/activity-logs",
    {
      params: ListGuildActivityLogsPathParams,
      query: ListGuildActivityLogsQuery,
      success: ListGuildActivityLogs200,
      error: [Unauthorized, Forbidden, AuthorizationUnavailable],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "listGuildActivityLogs")
    .annotate(OpenApi.Summary, "List a guild's activities"),
  HttpApiEndpoint.get(
    "suggestActorNames",
    "/guilds/:guildId/activity-logs/actor-name-suggestions",
    {
      params: SuggestActorNamesPathParams,
      query: SuggestActorNamesQuery,
      success: SuggestActorNames200,
      error: [Unauthorized, Forbidden, AuthorizationUnavailable],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "suggestActorNames")
    .annotate(OpenApi.Summary, "Get actor name suggestions for a guild"),
  HttpApiEndpoint.get(
    "suggestWorlds",
    "/guilds/:guildId/activity-logs/world-suggestions",
    {
      params: SuggestWorldsPathParams,
      query: SuggestWorldsQuery,
      success: SuggestWorlds200,
      error: [Unauthorized, Forbidden, AuthorizationUnavailable],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "suggestWorlds")
    .annotate(OpenApi.Summary, "Get world suggestions for a guild"),
  HttpApiEndpoint.get(
    "suggestClanNames",
    "/guilds/:guildId/activity-logs/clan-name-suggestions",
    {
      params: SuggestClanNamesPathParams,
      query: SuggestClanNamesQuery,
      success: SuggestClanNames200,
      error: [Unauthorized, Forbidden, AuthorizationUnavailable],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "suggestClanNames")
    .annotate(OpenApi.Summary, "Get clan name suggestions for a guild"),
  HttpApiEndpoint.get(
    "getMemberActivityStats",
    "/guilds/:guildId/member-activity-stats",
    {
      params: GetMemberActivityStatsPathParams,
      success: GetMemberActivityStats200,
      error: [Unauthorized, Forbidden, AuthorizationUnavailable],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getMemberActivityStats")
    .annotate(
      OpenApi.Summary,
      "Get activity stats for guild members by source",
    ),
  HttpApiEndpoint.get("getActivityLog", "/guilds/:guildId/activity-logs/:id", {
    params: GetActivityLogPathParams,
    success: GetActivityLog200,
    error: [Unauthorized, Forbidden, NotFound, AuthorizationUnavailable],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getActivityLog")
    .annotate(OpenApi.Summary, "Get an activity"),
  HttpApiEndpoint.delete(
    "deleteActivityLog",
    "/guilds/:guildId/activity-logs/:id",
    {
      params: DeleteActivityLogPathParams,
      success: DeleteActivityLog200,
      error: [Unauthorized, Forbidden, NotFound, AuthorizationUnavailable],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteActivityLog")
    .annotate(OpenApi.Summary, "Delete an activity"),
) {}
