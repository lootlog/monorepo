import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import {
  UserKillAnalyticsQuery,
  UserKillAnalyticsResponse,
  UserKillActivityQuery,
  UserKillActivityResponse,
  UserKillCharactersResponse,
} from "./analytics-schemas.js";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  CreateKillResponse,
  CreateKillRequest,
  GuildKillStatsResponse,
  KillOrganizationPath,
  GuildKillStatsQuery,
  GuildTopKillersByTypeResponse,
  GuildTopKillersQuery,
  GuildTopNpcsResponse,
  GuildTopNpcsQuery,
  MemberKillsResponse,
  MemberKillsPath,
  MemberKillsQuery,
  NpcKillersResponse,
  NpcKillersPath,
  NpcKillersQuery,
  UserKillStatsResponse,
  UserKillStatsQuery,
  UserNpcKillsResponse,
  UserNpcKillsQuery,
} from "./schemas.js";

export class KillsGroup extends apiGroup("kills")
  .add(
    HttpApiEndpoint.post("createKill", "/kills", {
      payload: CreateKillRequest,
      success: CreateKillResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(400),
    })
      .annotate(OpenApi.Summary, "Record a kill")
      .annotate(
        OpenApi.Description,
        "Records an NPC kill. Guilds are auto-detected from user lootlog config (loot/timer whitelists).",
      ),
    HttpApiEndpoint.get("getGuildKillStats", "/guilds/:guildId/stats/kills", {
      params: KillOrganizationPath,
      query: GuildKillStatsQuery,
      success: GuildKillStatsResponse,
      error: httpErrors(403, 404),
    })
      .annotate(OpenApi.Summary, "Get guild kill statistics")
      .annotate(
        OpenApi.Description,
        "Includes an overview and a member ranking.",
      ),
    HttpApiEndpoint.get("getUserKillStats", "/users/@me/stats/kills", {
      query: UserKillStatsQuery,
      success: UserKillStatsResponse,
    })
      .annotate(OpenApi.Summary, "Get personal kill statistics")
      .annotate(
        OpenApi.Description,
        "Across all guilds, counting each kill once.",
      ),
    HttpApiEndpoint.get(
      "getUserKillAnalytics",
      "/users/@me/stats/kills/analytics",
      { query: UserKillAnalyticsQuery, success: UserKillAnalyticsResponse },
    )
      .annotate(OpenApi.Summary, "Get personal kill analytics")
      .annotate(
        OpenApi.Description,
        "Calendar-day analytics in Europe/Warsaw. Current-day/hour data is partial; untimed lifetime history is never distributed backwards. The NPC ranking lists up to 500 NPCs killed in the period, most killed first. Comparisons exclude the current incomplete hour.",
      ),
    HttpApiEndpoint.get(
      "getUserKillActivity",
      "/users/@me/stats/kills/activity",
      { query: UserKillActivityQuery, success: UserKillActivityResponse },
    ).annotate(OpenApi.Summary, "Get 16 weeks of personal kill activity"),
    HttpApiEndpoint.get(
      "getUserKillCharacters",
      "/users/@me/stats/kills/characters",
      { success: UserKillCharactersResponse },
    )
      .annotate(OpenApi.Summary, "List characters with personal kills")
      .annotate(
        OpenApi.Description,
        "Characters of the authenticated user with kills recorded since per-character tracking began, most recently active first.",
      ),
    HttpApiEndpoint.get("getUserNpcKills", "/users/@me/kills/npcs", {
      query: UserNpcKillsQuery,
      success: UserNpcKillsResponse,
    })
      .annotate(OpenApi.Summary, "Get paginated list of killed NPCs")
      .annotate(
        OpenApi.Description,
        "NPCs the authenticated user killed; `search` filters them.",
      ),
    HttpApiEndpoint.get(
      "getGuildTopNpcs",
      "/guilds/:guildId/stats/kills/top-npcs",
      {
        params: KillOrganizationPath,
        query: GuildTopNpcsQuery,
        success: GuildTopNpcsResponse,
        error: httpErrors(403, 404),
      },
    ).annotate(OpenApi.Summary, "Get top killed NPCs in guild"),
    HttpApiEndpoint.get(
      "getGuildTopKillersByType",
      "/guilds/:guildId/stats/kills/top-killers",
      {
        params: KillOrganizationPath,
        query: GuildTopKillersQuery,
        success: GuildTopKillersByTypeResponse,
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Get top killers by NPC type in guild")
      .annotate(
        OpenApi.Description,
        "Members ranked by kill count for each of the TITAN, HERO and EVENT_HERO types.",
      ),
    HttpApiEndpoint.get(
      "getNpcKillers",
      "/guilds/:guildId/stats/kills/npcs/:npcId/killers",
      {
        params: NpcKillersPath,
        query: NpcKillersQuery,
        success: NpcKillersResponse,
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Get the killers ranking of an NPC")
      .annotate(OpenApi.Description, "Members sorted by kill count."),
    HttpApiEndpoint.get(
      "getMemberKills",
      "/guilds/:guildId/stats/kills/members/:memberId",
      {
        params: MemberKillsPath,
        query: MemberKillsQuery,
        success: MemberKillsResponse,
        error: httpErrors(403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Get a guild member's kill statistics")
      .annotate(
        OpenApi.Description,
        "Includes an overview and the NPCs the member killed.",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
