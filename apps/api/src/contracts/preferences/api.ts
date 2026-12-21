import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, OpenApi } from "effect/http-api";
import {
  GuildSettingsDocumentsQuerySchema,
  GuildSettingsDocumentsResponseSchema,
  SettingsDocumentsResponseSchema,
  SettingsDocumentsQuerySchema,
  PatchSettingsDocumentsSchema,
} from "@lootlog/schema/settings-documents";

export class PreferencesGroup extends apiGroup("preferences")
  .add(
    HttpApiEndpoint.get("getPreferences", "/preferences", {
      query: SettingsDocumentsQuerySchema,
      success: SettingsDocumentsResponseSchema,
      error: httpErrors(400, 403),
    }).annotate(OpenApi.Summary, "Get effective settings for multiple domains"),
    HttpApiEndpoint.get("getGuildPreferences", "/preferences/guilds", {
      query: GuildSettingsDocumentsQuerySchema,
      success: GuildSettingsDocumentsResponseSchema,
      error: httpErrors(400, 403),
    }).annotate(
      OpenApi.Summary,
      "Get guild-scoped settings for several guilds in one request",
    ),
    HttpApiEndpoint.patch("patchPreferences", "/preferences", {
      payload: PatchSettingsDocumentsSchema,
      success: SettingsDocumentsResponseSchema,
      error: httpErrors(400, 403, 409),
    }).annotate(
      OpenApi.Summary,
      "Atomically patch settings in multiple domains",
    ),
  )
  .middleware(BearerSecurityMiddleware) {}
