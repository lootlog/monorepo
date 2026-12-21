import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, OpenApi } from "effect/http-api";
import {
  CharacterLootlogConfigResponse,
  LootlogAccountPath,
  UpdateCharacterLootlogConfigRequest,
  PlayersCatchingOrganizationsResponse,
  PlayersCatchingOrganizationsRequest,
  AccountLootlogConfigResponse,
} from "./schemas.js";

export class UserLootlogConfigGroup extends apiGroup("user-lootlog-config")
  .add(
    HttpApiEndpoint.get(
      "getUserLootlogConfigByAccountId",
      "/users/@me/lootlog-config/accounts/:accountId",
      {
        params: LootlogAccountPath,
        success: AccountLootlogConfigResponse,
        error: httpErrors(404),
      },
    ).annotate(OpenApi.Summary, "Get user lootlog configuration"),
    HttpApiEndpoint.put(
      "createOrUpdateLootlogCharacterConfig",
      "/users/@me/lootlog-config/accounts/:accountId",
      {
        params: LootlogAccountPath,
        payload: UpdateCharacterLootlogConfigRequest,
        success: CharacterLootlogConfigResponse,
      },
    ).annotate(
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
      .annotate(OpenApi.Summary, "Get visible players catching guilds")
      .annotate(
        OpenApi.Description,
        "Retrieve shared accessible Lootlog guilds where visible players have catching enabled",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
