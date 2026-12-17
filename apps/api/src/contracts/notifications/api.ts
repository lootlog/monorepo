import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import { SuccessResponse } from "#src/contracts/shared";
import {
  OrganizationNotificationJobParams,
  NotificationRuleResponse,
  OrganizationNotificationParams,
  CreateNotificationRuleRequest,
  NotificationTargetResponse,
  CreateNotificationTargetRequest,
  OrganizationNotificationRuleParams,
  OrganizationNotificationTargetParams,
  AvailableOrganizationNotificationTargetsResponse,
  NotificationJobsResponse,
  OrganizationNotificationRulesResponse,
  OrganizationNotificationTargetsResponse,
  UpdateNotificationRuleRequest,
  UpdateNotificationTargetRequest,
  WatchedItemResponse,
  CreateWatchedItemRequest,
  NotificationRuleParams,
  NotificationTargetParams,
  WatchedItemParams,
  NotificationRulesResponse,
  UserNotificationTargetsResponse,
  WatchedItemsResponse,
  QuickAddWatchedItemRequest,
} from "./schemas.js";

export class NotificationsGroup extends HttpApiGroup.make("notifications").add(
  HttpApiEndpoint.get(
    "getGuildTargets",
    "/guilds/:guildId/notifications/targets",
    {
      params: OrganizationNotificationParams,
      success: OrganizationNotificationTargetsResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildTargets")
    .annotate(OpenApi.Summary, "Get guild notification targets"),
  HttpApiEndpoint.post(
    "createGuildTarget",
    "/guilds/:guildId/notifications/targets",
    {
      params: OrganizationNotificationParams,
      payload: CreateNotificationTargetRequest,
      success: NotificationTargetResponse.pipe(HttpApiSchema.status(201)),
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(400))],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createGuildTarget")
    .annotate(
      OpenApi.Summary,
      "Create or reactivate guild notification target",
    ),
  HttpApiEndpoint.get(
    "getAvailableGuildTargets",
    "/guilds/:guildId/notifications/targets/available",
    {
      params: OrganizationNotificationParams,
      success: AvailableOrganizationNotificationTargetsResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getAvailableGuildTargets")
    .annotate(OpenApi.Summary, "Get available guild notification targets")
    .annotate(
      OpenApi.Description,
      "Discord channels that can be chosen as targets.",
    ),
  HttpApiEndpoint.delete(
    "deleteGuildTarget",
    "/guilds/:guildId/notifications/targets/:targetId",
    {
      params: OrganizationNotificationTargetParams,
      success: SuccessResponse,
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(404))],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteGuildTarget")
    .annotate(OpenApi.Summary, "Delete guild notification target"),
  HttpApiEndpoint.patch(
    "updateGuildTarget",
    "/guilds/:guildId/notifications/targets/:targetId",
    {
      params: OrganizationNotificationTargetParams,
      payload: UpdateNotificationTargetRequest,
      success: NotificationTargetResponse,
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(404))],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateGuildTarget")
    .annotate(OpenApi.Summary, "Update guild notification target"),
  HttpApiEndpoint.get("getGuildRules", "/guilds/:guildId/notifications/rules", {
    params: OrganizationNotificationParams,
    success: OrganizationNotificationRulesResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildRules")
    .annotate(OpenApi.Summary, "Get guild notification rules"),
  HttpApiEndpoint.post(
    "createGuildRule",
    "/guilds/:guildId/notifications/rules",
    {
      params: OrganizationNotificationParams,
      payload: CreateNotificationRuleRequest,
      success: NotificationRuleResponse.pipe(HttpApiSchema.status(201)),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createGuildRule")
    .annotate(OpenApi.Summary, "Create guild notification rule"),
  HttpApiEndpoint.delete(
    "deleteGuildRule",
    "/guilds/:guildId/notifications/rules/:ruleId",
    {
      params: OrganizationNotificationRuleParams,
      success: SuccessResponse,
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(404))],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteGuildRule")
    .annotate(OpenApi.Summary, "Delete guild notification rule"),
  HttpApiEndpoint.patch(
    "updateGuildRule",
    "/guilds/:guildId/notifications/rules/:ruleId",
    {
      params: OrganizationNotificationRuleParams,
      payload: UpdateNotificationRuleRequest,
      success: NotificationRuleResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateGuildRule")
    .annotate(OpenApi.Summary, "Update guild notification rule"),
  HttpApiEndpoint.post(
    "rebuildGuildRuleJobs",
    "/guilds/:guildId/notifications/rules/:ruleId/rebuild-jobs",
    {
      params: OrganizationNotificationRuleParams,
      success: SuccessResponse.pipe(HttpApiSchema.status(201)),
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(404))],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "rebuildGuildRuleJobs")
    .annotate(OpenApi.Summary, "Rebuild guild notification jobs")
    .annotate(OpenApi.Description, "Rebuilds the pending jobs of one rule."),
  HttpApiEndpoint.post(
    "triggerGuildRuleTest",
    "/guilds/:guildId/notifications/rules/:ruleId/test",
    {
      params: OrganizationNotificationRuleParams,
      success: SuccessResponse.pipe(HttpApiSchema.status(201)),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "triggerGuildRuleTest")
    .annotate(OpenApi.Summary, "Trigger guild notification rule test"),
  HttpApiEndpoint.get("getGuildJobs", "/guilds/:guildId/notifications/jobs", {
    params: OrganizationNotificationParams,
    success: NotificationJobsResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildJobs")
    .annotate(OpenApi.Summary, "Get guild notification jobs")
    .annotate(OpenApi.Description, "Pending and recent jobs."),
  HttpApiEndpoint.delete(
    "cancelGuildJob",
    "/guilds/:guildId/notifications/jobs/:jobId",
    {
      params: OrganizationNotificationJobParams,
      success: SuccessResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "cancelGuildJob")
    .annotate(OpenApi.Summary, "Cancel guild notification job")
    .annotate(
      OpenApi.Description,
      "Only a pending or blocked job can be cancelled.",
    ),
  HttpApiEndpoint.get("getUserTargets", "/users/@me/notifications/targets", {
    success: UserNotificationTargetsResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getUserTargets")
    .annotate(OpenApi.Summary, "Get user notification targets"),
  HttpApiEndpoint.post("createUserTarget", "/users/@me/notifications/targets", {
    payload: CreateNotificationTargetRequest,
    success: NotificationTargetResponse.pipe(HttpApiSchema.status(201)),
    error: [HttpErrorResponse.pipe(HttpApiSchema.status(400))],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createUserTarget")
    .annotate(OpenApi.Summary, "Create or reactivate user notification target"),
  HttpApiEndpoint.delete(
    "deleteUserTarget",
    "/users/@me/notifications/targets/:targetId",
    {
      params: NotificationTargetParams,
      success: SuccessResponse,
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(404))],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteUserTarget")
    .annotate(OpenApi.Summary, "Delete user notification target"),
  HttpApiEndpoint.patch(
    "updateUserTarget",
    "/users/@me/notifications/targets/:targetId",
    {
      params: NotificationTargetParams,
      payload: UpdateNotificationTargetRequest,
      success: NotificationTargetResponse,
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(404))],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateUserTarget")
    .annotate(OpenApi.Summary, "Update user notification target"),
  HttpApiEndpoint.post(
    "triggerUserTargetTest",
    "/users/@me/notifications/targets/:targetId/test",
    {
      params: NotificationTargetParams,
      success: SuccessResponse.pipe(HttpApiSchema.status(201)),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "triggerUserTargetTest")
    .annotate(OpenApi.Summary, "Trigger user notification target test"),
  HttpApiEndpoint.get("getUserRules", "/users/@me/notifications/rules", {
    success: NotificationRulesResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getUserRules")
    .annotate(OpenApi.Summary, "Get user notification rules"),
  HttpApiEndpoint.post("createUserRule", "/users/@me/notifications/rules", {
    payload: CreateNotificationRuleRequest,
    success: NotificationRuleResponse.pipe(HttpApiSchema.status(201)),
    error: [
      HttpErrorResponse.pipe(HttpApiSchema.status(400)),
      HttpErrorResponse.pipe(HttpApiSchema.status(409)),
    ],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createUserRule")
    .annotate(OpenApi.Summary, "Create user notification rule"),
  HttpApiEndpoint.delete(
    "deleteUserRule",
    "/users/@me/notifications/rules/:ruleId",
    {
      params: NotificationRuleParams,
      success: SuccessResponse,
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(404))],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteUserRule")
    .annotate(OpenApi.Summary, "Delete user notification rule"),
  HttpApiEndpoint.patch(
    "updateUserRule",
    "/users/@me/notifications/rules/:ruleId",
    {
      params: NotificationRuleParams,
      payload: UpdateNotificationRuleRequest,
      success: NotificationRuleResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateUserRule")
    .annotate(OpenApi.Summary, "Update user notification rule"),
  HttpApiEndpoint.get("getUserJobs", "/users/@me/notifications/jobs", {
    success: NotificationJobsResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getUserJobs")
    .annotate(OpenApi.Summary, "Get user notification jobs")
    .annotate(OpenApi.Description, "Pending and recent jobs."),
  HttpApiEndpoint.get(
    "getWatchedItems",
    "/users/@me/notifications/watched-items",
    { success: WatchedItemsResponse },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getWatchedItems")
    .annotate(OpenApi.Summary, "Get watched items"),
  HttpApiEndpoint.post(
    "createWatchedItem",
    "/users/@me/notifications/watched-items",
    {
      payload: CreateWatchedItemRequest,
      success: WatchedItemResponse.pipe(HttpApiSchema.status(201)),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createWatchedItem")
    .annotate(OpenApi.Summary, "Create or reactivate watched item"),
  HttpApiEndpoint.post(
    "quickAddWatchedItem",
    "/users/@me/notifications/watched-items/quick-add",
    {
      payload: QuickAddWatchedItemRequest,
      success: WatchedItemResponse.pipe(HttpApiSchema.status(201)),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "quickAddWatchedItem")
    .annotate(OpenApi.Summary, "Quick add watched item")
    .annotate(OpenApi.Description, "Adds a guild scope to a watched item."),
  HttpApiEndpoint.delete(
    "deleteWatchedItem",
    "/users/@me/notifications/watched-items/:watchedItemId",
    {
      params: WatchedItemParams,
      success: SuccessResponse,
      error: [HttpErrorResponse.pipe(HttpApiSchema.status(404))],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteWatchedItem")
    .annotate(OpenApi.Summary, "Delete watched item"),
) {}
