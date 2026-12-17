import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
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

export class BingoGroup extends HttpApiGroup.make("bingo").add(
  HttpApiEndpoint.get("listBingoBoards", "/guilds/:guildId/bingo", {
    params: BingoGuildPath,
    success: BingoBoardListResponse,
    error: HttpErrorResponse.pipe(HttpApiSchema.status(403)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "listBingoBoards")
    .annotate(OpenApi.Summary, "List organization Bingo boards"),
  HttpApiEndpoint.post("createBingoBoard", "/guilds/:guildId/bingo", {
    params: BingoGuildPath,
    payload: CreateBingoBoardRequest,
    success: BingoBoardDetailResponse.pipe(HttpApiSchema.status(201)),
    error: HttpErrorResponse.pipe(HttpApiSchema.status(400)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createBingoBoard")
    .annotate(OpenApi.Summary, "Create organization Bingo board"),
  HttpApiEndpoint.get("getBingoBoard", "/guilds/:guildId/bingo/:boardId", {
    params: BingoBoardPath,
    success: BingoBoardDetailResponse,
    error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getBingoBoard")
    .annotate(OpenApi.Summary, "Get organization Bingo board details"),
  HttpApiEndpoint.patch("updateBingoBoard", "/guilds/:guildId/bingo/:boardId", {
    params: BingoBoardPath,
    payload: UpdateBingoBoardRequest,
    success: BingoBoardSummaryResponse,
    error: [
      HttpErrorResponse.pipe(HttpApiSchema.status(400)),
      HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    ],
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateBingoBoard")
    .annotate(OpenApi.Summary, "Update organization Bingo board settings"),
  HttpApiEndpoint.delete(
    "deleteBingoBoard",
    "/guilds/:guildId/bingo/:boardId",
    {
      params: BingoBoardPath,
      success: BingoMutationResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteBingoBoard")
    .annotate(OpenApi.Summary, "Delete organization Bingo board"),
  HttpApiEndpoint.put(
    "replaceBingoTiles",
    "/guilds/:guildId/bingo/:boardId/tiles",
    {
      params: BingoBoardPath,
      payload: ReplaceBingoTilesRequest,
      success: BingoBoardDetailResponse,
      error: [
        HttpErrorResponse.pipe(HttpApiSchema.status(400)),
        HttpErrorResponse.pipe(HttpApiSchema.status(404)),
      ],
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "replaceBingoTiles")
    .annotate(OpenApi.Summary, "Configure Bingo board tiles"),
  HttpApiEndpoint.post(
    "updateBingoTileProgress",
    "/guilds/:guildId/bingo/:boardId/tiles/:tileId/progress",
    {
      params: BingoTilePath,
      payload: UpdateBingoTileProgressRequest,
      success: BingoBoardDetailResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateBingoTileProgress")
    .annotate(
      OpenApi.Summary,
      "Manually update a member's Bingo tile progress",
    ),
) {}
