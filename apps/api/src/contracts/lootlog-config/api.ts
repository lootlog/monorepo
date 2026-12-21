import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, OpenApi } from "effect/http-api";
import {
  LootlogConfigResponse,
  LootlogConfigOrganizationPath,
  NpcLootlogConfigResponse,
  NpcLootlogConfigPath,
  UpdateNpcLootlogConfigRequest,
} from "./schemas.js";

export class LootlogConfigGroup extends apiGroup("lootlog-config")
  .add(
    HttpApiEndpoint.get("getLootlogConfig", "/guilds/:guildId/lootlog-config", {
      params: LootlogConfigOrganizationPath,
      success: LootlogConfigResponse,
      error: httpErrors(401, 403, 404),
    }).annotate(OpenApi.Summary, "Get lootlog configuration"),
    HttpApiEndpoint.put(
      "updateLootlogConfigNpc",
      "/guilds/:guildId/lootlog-config/:npcId",
      {
        params: NpcLootlogConfigPath,
        payload: UpdateNpcLootlogConfigRequest,
        success: NpcLootlogConfigResponse,
        error: httpErrors(401, 403, 404),
      },
    )
      .annotate(OpenApi.Summary, "Update NPC configuration")
      .annotate(
        OpenApi.Description,
        "Sets the allowed rarities for one NPC type.",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
