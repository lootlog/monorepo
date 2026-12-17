import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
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

export class TimersGroup extends HttpApiGroup.make("timers").add(
  HttpApiEndpoint.get("getAllTimers", "/timers", {
    query: TimersQuery,
    success: TimersResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getAllTimers")
    .annotate(
      OpenApi.Summary,
      "Get the user's timers in every accessible guild",
    ),
  HttpApiEndpoint.get("getRecentTimerHistory", "/timers/history", {
    query: RecentTimerHistoryQuery,
    success: TimerHistoryListResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getRecentTimerHistory")
    .annotate(OpenApi.Summary, "Get recent timer action history")
    .annotate(OpenApi.Description, "Only entries the caller can see."),
  HttpApiEndpoint.get("getTimers", "/guilds/:guildId/timers", {
    params: TimerListOrganizationPath,
    query: TimersQuery,
    success: TimersResponse,
    error: HttpErrorResponse.pipe(HttpApiSchema.status(403)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getTimers")
    .annotate(OpenApi.Summary, "Get guild timers"),
  HttpApiEndpoint.get("getHeroTimers", "/guilds/:guildId/timers/heroes", {
    params: TimerOrganizationPath,
    query: HeroTimersQuery,
    success: TimersResponse,
    error: HttpErrorResponse.pipe(HttpApiSchema.status(403)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getHeroTimers")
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
      error: HttpErrorResponse.pipe(HttpApiSchema.status(403)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "searchNpcsWithTimerData")
    .annotate(OpenApi.Summary, "Search NPCs with timer data")
    .annotate(
      OpenApi.Description,
      "Search the Organization's timed NPCs by name, runtime NPC id or template id, returning their latest respawn configuration. Results omit timers the caller's roles cannot view and cover every Organization world when `world` is omitted.",
    ),
  HttpApiEndpoint.post("createAutoTimer", "/timers/auto", {
    payload: CreateAutoTimerRequest,
    success: CreateAutoTimerResponse.pipe(HttpApiSchema.status(201)),
    error: [
      HttpErrorResponse.pipe(HttpApiSchema.status(400)),
      HttpErrorResponse.pipe(HttpApiSchema.status(403)),
      HttpErrorResponse.pipe(HttpApiSchema.status(409)),
    ],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createAutoTimer")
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
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "resetTimer")
    .annotate(OpenApi.Summary, "Reset timer"),
  HttpApiEndpoint.delete(
    "deleteTimer",
    "/guilds/:guildId/timers/:timerIdentifier",
    {
      params: TimerPath,
      query: TimersQuery,
      success: HttpApiSchema.Empty(200),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteTimer")
    .annotate(OpenApi.Summary, "Delete timer"),
  HttpApiEndpoint.get(
    "getTimerHistory",
    "/guilds/:guildId/timers/:timerIdentifier/history",
    {
      params: TimerPath,
      query: TimerHistoryQuery,
      success: TimerHistoryListResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getTimerHistory")
    .annotate(OpenApi.Summary, "Get timer action history"),
  HttpApiEndpoint.post(
    "restoreTimerFromHistory",
    "/guilds/:guildId/timers/history/:historyEntryId/restore",
    {
      params: TimerHistoryEntryPath,
      success: TimerResponse.pipe(HttpApiSchema.status(201)),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "restoreTimerFromHistory")
    .annotate(OpenApi.Summary, "Restore timer from history")
    .annotate(
      OpenApi.Description,
      "Restore a deleted timer from a DELETE history entry, or undo the latest RESET using its previous saved state. Reset rollback rejects later timer changes. Timers owned by an active event cannot be restored.",
    ),
  HttpApiEndpoint.post("createManualTimer", "/guilds/:guildId/timers/manual", {
    params: TimerOrganizationPath,
    payload: CreateManualTimerRequest,
    success: TimerResponse.pipe(HttpApiSchema.status(201)),
    error: [
      HttpErrorResponse.pipe(HttpApiSchema.status(403)),
      HttpErrorResponse.pipe(HttpApiSchema.status(400)),
      HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    ],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createManualTimer")
    .annotate(OpenApi.Summary, "Create manual timer"),
) {}
