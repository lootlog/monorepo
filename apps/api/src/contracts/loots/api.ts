import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import {
  LootOrganizationPath,
  LootsQuery,
  LootCommentResponse,
  LootPath,
  CreateLootCommentRequest,
  CreateLootResponse,
  CreateLootRequest,
  LootDetailResponse,
  LootListResponse,
  LootCommentsResponse,
  LootLikesResponse,
  LootStatsResponse,
  LootStatsQuery,
  UserLootStatsQuery,
  UserLootStatsResponse,
  ResolvedLootItemResponse,
  ResolveLootItemQuery,
  LootShareResponse,
  LootSharePath,
  UpdateLootShareRequest,
  CreateLootDrawRequest,
  LootDrawPath,
  LootDrawResponse,
  LootDrawsResponse,
  VoidLootDrawRequest,
} from "./schemas.js";
import {
  GuildWrappedPath,
  GuildWrappedResponse,
  UserWrappedGameTitleRequest,
  UserWrappedGameTitleResponse,
  UserWrappedPath,
  UserWrappedResponse,
  UserWrappedShareRequest,
  UserWrappedShareResponse,
  UserWrappedTitleResponse,
  WrappedTitlesResponse,
} from "./wrapped-schemas.js";

export class LootsGroup extends HttpApiGroup.make("loots").add(
  HttpApiEndpoint.get(
    "LootsControllerFetchLootsByGuildId",
    "/guilds/:guildId/loots",
    {
      params: LootOrganizationPath,
      query: LootsQuery,
      success: LootListResponse,
      error: [403, 404].map((status) =>
        HttpErrorResponse.pipe(HttpApiSchema.status(status)),
      ),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_fetchLootsByGuildId")
    .annotate(OpenApi.Summary, "Get guild loots")
    .annotate(
      OpenApi.Description,
      "Retrieve one page of a guild's loots, newest first, with optional filters. Pass the `nextCursor` of a page as `cursor` to read the next page with the same filters; `nextCursor` is null on the last page. A cursor replayed with different filters, or one that cannot be decoded, is rejected with 400 `INVALID_CURSOR`.",
    ),
  HttpApiEndpoint.get(
    "LootsControllerGetLootStats",
    "/guilds/:guildId/loots/stats",
    {
      params: LootOrganizationPath,
      query: LootStatsQuery,
      success: LootStatsResponse,
      error: [403, 404].map((status) =>
        HttpErrorResponse.pipe(HttpApiSchema.status(status)),
      ),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_getLootStats")
    .annotate(OpenApi.Summary, "Get guild loot statistics")
    .annotate(
      OpenApi.Description,
      "Retrieve aggregated loot statistics for a guild with optional time period and filters. A period starts its length before now, rounded down to the whole UTC hour, as kill statistics do. Timeline hours are UTC instants; days and weeks are calendar ones in Europe/Warsaw, given as their local midnight written in UTC. The strongest NPC of a loot names it: by type, then weight, level and id. legendaryItems counts every item of legendary rarity; topItems lists legends, which leave out blessings, upgrades and consumables.",
    ),
  HttpApiEndpoint.get(
    "LootsControllerGetUserLootStats",
    "/users/@me/stats/loots",
    { query: UserLootStatsQuery, success: UserLootStatsResponse },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_getUserLootStats")
    .annotate(OpenApi.Summary, "Get personal loot statistics")
    .annotate(
      OpenApi.Description,
      "Loots of fights that a character registered by the authenticated user took part in, limited to loots their Organizations let them read. Days are calendar days in Europe/Warsaw; the timeline is daily up to 30 days and weekly beyond. legendaryItems and caughtLegendaryItems count every item of legendary rarity; legends and monsters list legends, which leave out blessings, upgrades and consumables.",
    ),
  HttpApiEndpoint.get(
    "LootsControllerGetUserWrapped",
    "/users/@me/wrapped/:year",
    {
      params: UserWrappedPath,
      success: UserWrappedResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_getUserWrapped")
    .annotate(OpenApi.Summary, "Get the personal year in review")
    .annotate(
      OpenApi.Description,
      "Loots, kills, teammates, PvP and online time of the authenticated user for one calendar year in Europe/Warsaw. The result is stored: it is recomputed at most once a day while the year lasts and stays fixed once computed after the year ended. pvp and online are null when the user has none or their service did not answer. Loots are those of fights that a character registered by the user took part in, each counted once however many Organizations recorded it, limited to loots their Organizations let them read. legends leave out blessings, upgrades and consumables. legendsCaught and legendsToOthers follow the loot share; a legend without a known receiver counts in neither. Kills cover the tracked NPC types since kill history began, so trackedSince may be later than the start of the year. Teammates are other accounts met in those loots. Days, months, weekdays and hours are local to Europe/Warsaw.",
    ),
  HttpApiEndpoint.get(
    "LootsControllerGetUserWrappedTitle",
    "/users/@me/wrapped/:year/title",
    {
      params: UserWrappedPath,
      success: UserWrappedTitleResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_getUserWrappedTitle")
    .annotate(OpenApi.Summary, "Get the stored title of the year")
    .annotate(
      OpenApi.Description,
      "The title of the year from the last stored year in review of the authenticated user, without computing it. title is null until the user opens their year in review for that year.",
    ),
  HttpApiEndpoint.put(
    "LootsControllerShareUserWrapped",
    "/users/@me/wrapped/:year/share",
    {
      params: UserWrappedPath,
      payload: UserWrappedShareRequest,
      success: UserWrappedShareResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_shareUserWrapped")
    .annotate(OpenApi.Summary, "Share the personal year in review")
    .annotate(
      OpenApi.Description,
      "Saves the chosen style and returns the share token. The token stays the same on repeated calls; anyone holding it can read the year in review.",
    ),
  HttpApiEndpoint.delete(
    "LootsControllerUnshareUserWrapped",
    "/users/@me/wrapped/:year/share",
    {
      params: UserWrappedPath,
      success: UserWrappedShareResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_unshareUserWrapped")
    .annotate(OpenApi.Summary, "Stop sharing the personal year in review")
    .annotate(
      OpenApi.Description,
      "Revokes the share token. A later share issues a new one.",
    ),
  HttpApiEndpoint.put(
    "LootsControllerShowUserWrappedTitle",
    "/users/@me/wrapped/:year/game-title",
    {
      params: UserWrappedPath,
      payload: UserWrappedGameTitleRequest,
      success: UserWrappedGameTitleResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_showUserWrappedTitle")
    .annotate(OpenApi.Summary, "Show or hide the title of the year in the game")
    .annotate(
      OpenApi.Description,
      "Chooses whether other Lootlog users see the title of the year of the authenticated user on the characters of Margonem accounts the user proved to play. Hidden until the user turns it on.",
    ),
  HttpApiEndpoint.get("LootsControllerGetWrappedTitles", "/wrapped-titles", {
    success: WrappedTitlesResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_getWrappedTitles")
    .annotate(OpenApi.Summary, "Get the titles of the year shown in the game")
    .annotate(
      OpenApi.Description,
      "List every Margonem account whose latest proven player chose to show a title of the year, with that title, for any signed-in user; the list names no Lootlog user and is empty while the feature is switched off",
    ),
  HttpApiEndpoint.get(
    "LootsControllerGetGuildWrapped",
    "/guilds/:guildId/wrapped/:year",
    {
      params: GuildWrappedPath,
      success: GuildWrappedResponse,
      error: [403, 404].map((status) =>
        HttpErrorResponse.pipe(HttpApiSchema.status(status)),
      ),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_getGuildWrapped")
    .annotate(OpenApi.Summary, "Get the Organization year in review")
    .annotate(
      OpenApi.Description,
      "Loots, kills and awards of one Organization for a calendar year in Europe/Warsaw, limited to the loots and kills the caller's roles may read; the result is stored per visibility and recomputed at most once a day while the year lasts. luckiest caught the most legends by loot share; unluckiest has the lowest share of caught legends among those who watched at least ten go to someone else. socialite met the most different accounts in loots with a heroic or legendary item. hardestWorker and nightOwl (22:00 to 05:00) are Members by kills; the other awards name characters. standing ranks the Organization by its loots among all Organizations and names none of them; it is null when fewer than ten have loots or the caller cannot read every loot of the Organization.",
    ),
  HttpApiEndpoint.get(
    "LootsControllerResolveLootItemByHid",
    "/guilds/:guildId/loots/items/resolve",
    {
      params: LootOrganizationPath,
      query: ResolveLootItemQuery,
      success: ResolvedLootItemResponse,
      error: [403, 404].map((status) =>
        HttpErrorResponse.pipe(HttpApiSchema.status(status)),
      ),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_resolveLootItemByHid")
    .annotate(OpenApi.Summary, "Resolve loot item by HID")
    .annotate(OpenApi.Description, "Returns the item without its full loot."),
  HttpApiEndpoint.get(
    "LootsControllerFetchLootById",
    "/guilds/:guildId/loots/:lootId",
    {
      params: LootPath,
      success: LootDetailResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_fetchLootById")
    .annotate(OpenApi.Summary, "Get a loot"),
  HttpApiEndpoint.delete(
    "LootsControllerDeleteLoot",
    "/guilds/:guildId/loots/:lootId",
    {
      params: LootPath,
      success: HttpApiSchema.Empty(200),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_deleteLoot")
    .annotate(OpenApi.Summary, "Archive loot"),
  HttpApiEndpoint.post("LootsControllerCreateLoot", "/loots", {
    payload: CreateLootRequest,
    success: CreateLootResponse.pipe(HttpApiSchema.status(201)),
    error: [400, 403, 503].map((status) =>
      HttpErrorResponse.pipe(HttpApiSchema.status(status)),
    ),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_createLoot")
    .annotate(OpenApi.Summary, "Create loot"),
  HttpApiEndpoint.get(
    "LootsControllerGetComments",
    "/guilds/:guildId/loots/:lootId/comments",
    {
      params: LootPath,
      success: LootCommentsResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_getComments")
    .annotate(OpenApi.Summary, "Get loot comments"),
  HttpApiEndpoint.post(
    "LootsControllerCreateComment",
    "/guilds/:guildId/loots/:lootId/comments",
    {
      params: LootPath,
      payload: CreateLootCommentRequest,
      success: LootCommentResponse.pipe(HttpApiSchema.status(201)),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_createComment")
    .annotate(OpenApi.Summary, "Create loot comment"),
  HttpApiEndpoint.get(
    "LootsControllerGetDraws",
    "/guilds/:guildId/loots/:lootId/draws",
    {
      params: LootPath,
      success: LootDrawsResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_getDraws")
    .annotate(OpenApi.Summary, "Get loot draws")
    .annotate(
      OpenApi.Description,
      "List the draws run for a loot's items, newest first, voided ones included",
    ),
  HttpApiEndpoint.post(
    "LootsControllerCreateDraw",
    "/guilds/:guildId/loots/:lootId/draws",
    {
      params: LootPath,
      payload: CreateLootDrawRequest,
      success: LootDrawResponse.pipe(HttpApiSchema.status(201)),
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_createDraw")
    .annotate(OpenApi.Summary, "Draw a loot item")
    .annotate(
      OpenApi.Description,
      "Draw a legendary item that is not permanently bound among the player who caught it and eligible players outside the party; the server picks the winner. Requires loot management. 409 while the item has a standing draw",
    ),
  HttpApiEndpoint.post(
    "LootsControllerVoidDraw",
    "/guilds/:guildId/loots/:lootId/draws/:drawId/void",
    {
      params: LootDrawPath,
      payload: VoidLootDrawRequest,
      success: LootDrawResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
        HttpErrorResponse.pipe(HttpApiSchema.status(409)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_voidDraw")
    .annotate(OpenApi.Summary, "Void a loot draw")
    .annotate(
      OpenApi.Description,
      "Void a draw with a reason so the item can be drawn again; the voided draw stays in the history. Requires loot management",
    ),
  HttpApiEndpoint.put(
    "LootsControllerLikeLoot",
    "/guilds/:guildId/loots/:lootId/likes",
    {
      params: LootPath,
      success: LootLikesResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_likeLoot")
    .annotate(OpenApi.Summary, "Like loot")
    .annotate(
      OpenApi.Description,
      "Like a loot as the caller; repeating the request keeps one like",
    ),
  HttpApiEndpoint.delete(
    "LootsControllerUnlikeLoot",
    "/guilds/:guildId/loots/:lootId/likes",
    {
      params: LootPath,
      success: LootLikesResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(403)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_unlikeLoot")
    .annotate(OpenApi.Summary, "Unlike loot")
    .annotate(
      OpenApi.Description,
      "Remove the caller's like from a loot; succeeds when there is none",
    ),
  HttpApiEndpoint.patch("LootsControllerUpdateLoot", "/loots/:id", {
    params: LootSharePath,
    payload: UpdateLootShareRequest,
    success: LootShareResponse,
    error: [400, 403, 404, 409, 503].map((status) =>
      HttpErrorResponse.pipe(HttpApiSchema.status(status)),
    ),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "LootsController_updateLoot")
    .annotate(OpenApi.Summary, "Update loot"),
) {}
