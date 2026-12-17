import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import {
  CharacterLootlogConfigResponse,
  LootlogAccountPath,
  UpdateCharacterLootlogConfigRequest,
  PlayersCatchingOrganizationsResponse,
  PlayersCatchingOrganizationsRequest,
  AccountLootlogConfigResponse,
} from "./schemas.js";

export class UserLootlogConfigGroup extends HttpApiGroup.make(
  "user-lootlog-config",
).add(
  HttpApiEndpoint.get(
    "getUserLootlogConfigByAccountId",
    "/users/@me/lootlog-config/accounts/:accountId",
    {
      params: LootlogAccountPath,
      success: AccountLootlogConfigResponse,
      error: HttpErrorResponse.pipe(HttpApiSchema.status(404)),
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getUserLootlogConfigByAccountId")
    .annotate(OpenApi.Summary, "Get user lootlog configuration"),
  HttpApiEndpoint.put(
    "createOrUpdateLootlogCharacterConfig",
    "/users/@me/lootlog-config/accounts/:accountId",
    {
      params: LootlogAccountPath,
      payload: UpdateCharacterLootlogConfigRequest,
      success: CharacterLootlogConfigResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createOrUpdateLootlogCharacterConfig")
    .annotate(
      OpenApi.Summary,
      "Create or update lootlog character configuration",
    ),
  HttpApiEndpoint.post(
    "getPlayersCatchingGuilds",
    "/users/@me/lootlog-config/players/catching-guilds/batch",
    {
      payload: PlayersCatchingOrganizationsRequest,
      success: PlayersCatchingOrganizationsResponse,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getPlayersCatchingGuilds")
    .annotate(OpenApi.Summary, "Get visible players catching guilds")
    .annotate(
      OpenApi.Description,
      "Retrieve shared accessible Lootlog guilds where visible players have catching enabled",
    ),
) {}
