import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
import {
  BingoBoardDetailResponse,
  BingoBoardListResponse,
  BingoBoardPath,
  BingoBoardSummaryResponse,
  BingoGuildPath,
  BingoMutationResponse,
  BingoTilePath,
  CreateBingoBoardRequest,
  ReplaceBingoTilesRequest,
  UpdateBingoBoardRequest,
  UpdateBingoTileProgressRequest,
} from "./schemas.js";

export class BingoGroup extends apiGroup("bingo")
  .add(
    HttpApiEndpoint.get("listBingoBoards", "/guilds/:guildId/bingo", {
      params: BingoGuildPath,
      success: BingoBoardListResponse,
      error: httpErrors(403),
    }).annotate(OpenApi.Summary, "List organization Bingo boards"),
    HttpApiEndpoint.post("createBingoBoard", "/guilds/:guildId/bingo", {
      params: BingoGuildPath,
      payload: CreateBingoBoardRequest,
      success: BingoBoardDetailResponse.pipe(HttpApiSchema.status(201)),
      error: httpErrors(400),
    }).annotate(OpenApi.Summary, "Create organization Bingo board"),
    HttpApiEndpoint.get("getBingoBoard", "/guilds/:guildId/bingo/:boardId", {
      params: BingoBoardPath,
      success: BingoBoardDetailResponse,
      error: httpErrors(404),
    }).annotate(OpenApi.Summary, "Get organization Bingo board details"),
    HttpApiEndpoint.patch(
      "updateBingoBoard",
      "/guilds/:guildId/bingo/:boardId",
      {
        params: BingoBoardPath,
        payload: UpdateBingoBoardRequest,
        success: BingoBoardSummaryResponse,
        error: httpErrors(400, 404),
      },
    ).annotate(OpenApi.Summary, "Update organization Bingo board settings"),
    HttpApiEndpoint.delete(
      "deleteBingoBoard",
      "/guilds/:guildId/bingo/:boardId",
      {
        params: BingoBoardPath,
        success: BingoMutationResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Delete organization Bingo board"),
    HttpApiEndpoint.put(
      "replaceBingoTiles",
      "/guilds/:guildId/bingo/:boardId/tiles",
      {
        params: BingoBoardPath,
        payload: ReplaceBingoTilesRequest,
        success: BingoBoardDetailResponse,
        error: httpErrors(400, 404),
      },
    ).annotate(OpenApi.Summary, "Configure Bingo board tiles"),
    HttpApiEndpoint.post(
      "updateBingoTileProgress",
      "/guilds/:guildId/bingo/:boardId/tiles/:tileId/progress",
      {
        params: BingoTilePath,
        payload: UpdateBingoTileProgressRequest,
        success: BingoBoardDetailResponse,
        error: httpErrors(404),
      },
    ).annotate(
      OpenApi.Summary,
      "Manually update a member's Bingo tile progress",
    ),
  )
  .middleware(BearerSecurityMiddleware) {}
