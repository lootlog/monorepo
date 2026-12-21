import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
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

export class NotificationsGroup extends apiGroup("notifications")
  .add(
    HttpApiEndpoint.get(
      "getGuildTargets",
      "/guilds/:guildId/notifications/targets",
      {
        params: OrganizationNotificationParams,
        success: OrganizationNotificationTargetsResponse,
      },
    ).annotate(OpenApi.Summary, "Get guild notification targets"),
    HttpApiEndpoint.post(
      "createGuildTarget",
      "/guilds/:guildId/notifications/targets",
      {
        params: OrganizationNotificationParams,
        payload: CreateNotificationTargetRequest,
        success: NotificationTargetResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(400),
      },
    ).annotate(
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
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Delete guild notification target"),
    HttpApiEndpoint.patch(
      "updateGuildTarget",
      "/guilds/:guildId/notifications/targets/:targetId",
      {
        params: OrganizationNotificationTargetParams,
        payload: UpdateNotificationTargetRequest,
        success: NotificationTargetResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Update guild notification target"),
    HttpApiEndpoint.get(
      "getGuildRules",
      "/guilds/:guildId/notifications/rules",
      {
        params: OrganizationNotificationParams,
        success: OrganizationNotificationRulesResponse,
      },
    ).annotate(OpenApi.Summary, "Get guild notification rules"),
    HttpApiEndpoint.post(
      "createGuildRule",
      "/guilds/:guildId/notifications/rules",
      {
        params: OrganizationNotificationParams,
        payload: CreateNotificationRuleRequest,
        success: NotificationRuleResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(400, 404, 409),
      },
    ).annotate(OpenApi.Summary, "Create guild notification rule"),
    HttpApiEndpoint.delete(
      "deleteGuildRule",
      "/guilds/:guildId/notifications/rules/:ruleId",
      {
        params: OrganizationNotificationRuleParams,
        success: SuccessResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Delete guild notification rule"),
    HttpApiEndpoint.patch(
      "updateGuildRule",
      "/guilds/:guildId/notifications/rules/:ruleId",
      {
        params: OrganizationNotificationRuleParams,
        payload: UpdateNotificationRuleRequest,
        success: NotificationRuleResponse,
        error: httpErrors(400, 404),
      },
    ).annotate(OpenApi.Summary, "Update guild notification rule"),
    HttpApiEndpoint.post(
      "rebuildGuildRuleJobs",
      "/guilds/:guildId/notifications/rules/:ruleId/rebuild-jobs",
      {
        params: OrganizationNotificationRuleParams,
        success: SuccessResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(404),
      },
    )
      .annotate(OpenApi.Summary, "Rebuild guild notification jobs")
      .annotate(OpenApi.Description, "Rebuilds the pending jobs of one rule."),
    HttpApiEndpoint.post(
      "triggerGuildRuleTest",
      "/guilds/:guildId/notifications/rules/:ruleId/test",
      {
        params: OrganizationNotificationRuleParams,
        success: SuccessResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(400, 404, 409),
      },
    ).annotate(OpenApi.Summary, "Trigger guild notification rule test"),
    HttpApiEndpoint.get("getGuildJobs", "/guilds/:guildId/notifications/jobs", {
      params: OrganizationNotificationParams,
      success: NotificationJobsResponse,
    })
      .annotate(OpenApi.Summary, "Get guild notification jobs")
      .annotate(OpenApi.Description, "Pending and recent jobs."),
    HttpApiEndpoint.delete(
      "cancelGuildJob",
      "/guilds/:guildId/notifications/jobs/:jobId",
      {
        params: OrganizationNotificationJobParams,
        success: SuccessResponse,
        error: httpErrors(400, 404),
      },
    )
      .annotate(OpenApi.Summary, "Cancel guild notification job")
      .annotate(
        OpenApi.Description,
        "Only a pending or blocked job can be cancelled.",
      ),
    HttpApiEndpoint.get("getUserTargets", "/users/@me/notifications/targets", {
      success: UserNotificationTargetsResponse,
    }).annotate(OpenApi.Summary, "Get user notification targets"),
    HttpApiEndpoint.post(
      "createUserTarget",
      "/users/@me/notifications/targets",
      {
        payload: CreateNotificationTargetRequest,
        success: NotificationTargetResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(400),
      },
    ).annotate(
      OpenApi.Summary,
      "Create or reactivate user notification target",
    ),
    HttpApiEndpoint.delete(
      "deleteUserTarget",
      "/users/@me/notifications/targets/:targetId",
      {
        params: NotificationTargetParams,
        success: SuccessResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Delete user notification target"),
    HttpApiEndpoint.patch(
      "updateUserTarget",
      "/users/@me/notifications/targets/:targetId",
      {
        params: NotificationTargetParams,
        payload: UpdateNotificationTargetRequest,
        success: NotificationTargetResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Update user notification target"),
    HttpApiEndpoint.post(
      "triggerUserTargetTest",
      "/users/@me/notifications/targets/:targetId/test",
      {
        params: NotificationTargetParams,
        success: SuccessResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(409, 400, 404),
      },
    ).annotate(OpenApi.Summary, "Trigger user notification target test"),
    HttpApiEndpoint.get("getUserRules", "/users/@me/notifications/rules", {
      success: NotificationRulesResponse,
    }).annotate(OpenApi.Summary, "Get user notification rules"),
    HttpApiEndpoint.post("createUserRule", "/users/@me/notifications/rules", {
      payload: CreateNotificationRuleRequest,
      success: NotificationRuleResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(400, 409),
    }).annotate(OpenApi.Summary, "Create user notification rule"),
    HttpApiEndpoint.delete(
      "deleteUserRule",
      "/users/@me/notifications/rules/:ruleId",
      {
        params: NotificationRuleParams,
        success: SuccessResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Delete user notification rule"),
    HttpApiEndpoint.patch(
      "updateUserRule",
      "/users/@me/notifications/rules/:ruleId",
      {
        params: NotificationRuleParams,
        payload: UpdateNotificationRuleRequest,
        success: NotificationRuleResponse,
        error: httpErrors(400, 404),
      },
    ).annotate(OpenApi.Summary, "Update user notification rule"),
    HttpApiEndpoint.get("getUserJobs", "/users/@me/notifications/jobs", {
      success: NotificationJobsResponse,
    })
      .annotate(OpenApi.Summary, "Get user notification jobs")
      .annotate(OpenApi.Description, "Pending and recent jobs."),
    HttpApiEndpoint.get(
      "getWatchedItems",
      "/users/@me/notifications/watched-items",
      { success: WatchedItemsResponse },
    ).annotate(OpenApi.Summary, "Get watched items"),
    HttpApiEndpoint.post(
      "createWatchedItem",
      "/users/@me/notifications/watched-items",
      {
        payload: CreateWatchedItemRequest,
        success: WatchedItemResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(400, 409),
      },
    ).annotate(OpenApi.Summary, "Create or reactivate watched item"),
    HttpApiEndpoint.post(
      "quickAddWatchedItem",
      "/users/@me/notifications/watched-items/quick-add",
      {
        payload: QuickAddWatchedItemRequest,
        success: WatchedItemResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(400, 409),
      },
    )
      .annotate(OpenApi.Summary, "Quick add watched item")
      .annotate(OpenApi.Description, "Adds a guild scope to a watched item."),
    HttpApiEndpoint.delete(
      "deleteWatchedItem",
      "/users/@me/notifications/watched-items/:watchedItemId",
      {
        params: WatchedItemParams,
        success: SuccessResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Delete watched item"),
  )
  .middleware(BearerSecurityMiddleware) {}
