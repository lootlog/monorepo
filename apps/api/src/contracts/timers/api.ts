import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  CreateAutoTimerResponse,
  CreateAutoTimerRequest,
  TimerResponse,
  TimerOrganizationPath,
  CreateManualTimerRequest,
  TimerPath,
  TimersQuery,
  HeroTimersQuery,
  TimersResponse,
  TimerHistoryListResponse,
  RecentTimerHistoryQuery,
  TimerHistoryQuery,
  TimerListOrganizationPath,
  ResetTimerRequest,
  TimerHistoryEntryPath,
  TimerNpcSearchResponse,
  TimerNpcSearchQuery,
} from "./schemas.js";

export class TimersGroup extends apiGroup("timers")
  .add(
    HttpApiEndpoint.get("getAllTimers", "/timers", {
      query: TimersQuery,
      success: TimersResponse,
    }).annotate(
      OpenApi.Summary,
      "Get the user's timers in every accessible guild",
    ),
    HttpApiEndpoint.get("getRecentTimerHistory", "/timers/history", {
      query: RecentTimerHistoryQuery,
      success: TimerHistoryListResponse,
    })
      .annotate(OpenApi.Summary, "Get recent timer action history")
      .annotate(OpenApi.Description, "Only entries the caller can see."),
    HttpApiEndpoint.get("getTimers", "/guilds/:guildId/timers", {
      params: TimerListOrganizationPath,
      query: TimersQuery,
      success: TimersResponse,
      error: httpErrors(403),
    }).annotate(OpenApi.Summary, "Get guild timers"),
    HttpApiEndpoint.get("getHeroTimers", "/guilds/:guildId/timers/heroes", {
      params: TimerOrganizationPath,
      query: HeroTimersQuery,
      success: TimersResponse,
      error: httpErrors(403),
    })
      .annotate(OpenApi.Summary, "Get the latest hero timers")
      .annotate(
        OpenApi.Description,
        "Retrieve the latest timer of every hero and event hero on one Organization world, including timers whose spawn window has ended or that were deleted. Results omit timers the caller's roles cannot view.",
      ),
    HttpApiEndpoint.get(
      "searchNpcsWithTimerData",
      "/guilds/:guildId/timers/npcs/search",
      {
        params: TimerOrganizationPath,
        query: TimerNpcSearchQuery,
        success: TimerNpcSearchResponse,
        error: httpErrors(403),
      },
    )
      .annotate(OpenApi.Summary, "Search NPCs with timer data")
      .annotate(
        OpenApi.Description,
        "Search the Organization's timed NPCs by name, runtime NPC id or template id, returning their latest respawn configuration. Results omit timers the caller's roles cannot view and cover every Organization world when `world` is omitted.",
      ),
    HttpApiEndpoint.post("createAutoTimer", "/timers/auto", {
      payload: CreateAutoTimerRequest,
      success: CreateAutoTimerResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(400, 403, 409),
    })
      .annotate(OpenApi.Summary, "Create automatic timers")
      .annotate(
        OpenApi.Description,
        "Resolve target guilds from character catching settings and create timers for them",
      ),
    HttpApiEndpoint.patch(
      "resetTimer",
      "/guilds/:guildId/timers/:timerIdentifier/reset",
      {
        params: TimerPath,
        payload: ResetTimerRequest,
        success: TimerResponse,
        error: httpErrors(403, 404, 400),
      },
    ).annotate(OpenApi.Summary, "Reset timer"),
    HttpApiEndpoint.delete(
      "deleteTimer",
      "/guilds/:guildId/timers/:timerIdentifier",
      {
        params: TimerPath,
        query: TimersQuery,
        success: HttpApiSchema.Empty(200),
        error: httpErrors(403, 404, 400),
      },
    ).annotate(OpenApi.Summary, "Delete timer"),
    HttpApiEndpoint.get(
      "getTimerHistory",
      "/guilds/:guildId/timers/:timerIdentifier/history",
      {
        params: TimerPath,
        query: TimerHistoryQuery,
        success: TimerHistoryListResponse,
        error: httpErrors(400, 403, 404),
      },
    ).annotate(OpenApi.Summary, "Get timer action history"),
    HttpApiEndpoint.post(
      "restoreTimerFromHistory",
      "/guilds/:guildId/timers/history/:historyEntryId/restore",
      {
        params: TimerHistoryEntryPath,
        success: TimerResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(400, 403, 404, 409),
      },
    )
      .annotate(OpenApi.Summary, "Restore timer from history")
      .annotate(
        OpenApi.Description,
        "Restore a deleted timer from a DELETE history entry, or undo the latest RESET using its previous saved state. Reset rollback rejects later timer changes. Timers owned by an active event cannot be restored.",
      ),
    HttpApiEndpoint.post(
      "createManualTimer",
      "/guilds/:guildId/timers/manual",
      {
        params: TimerOrganizationPath,
        payload: CreateManualTimerRequest,
        success: TimerResponse.pipe(HttpApiSchema.status(201)),
        error: httpErrors(403, 400, 404),
      },
    ).annotate(OpenApi.Summary, "Create manual timer"),
  )
  .middleware(BearerSecurityMiddleware) {}
