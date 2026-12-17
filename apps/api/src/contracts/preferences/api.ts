import { HttpErrorResponse } from "@lootlog/protocol/http/errors";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import {
  GuildSettingsDocumentsQuerySchema,
  GuildSettingsDocumentsResponseSchema,
  SettingsDocumentsResponseSchema,
  SettingsDocumentsQuerySchema,
  PatchSettingsDocumentsSchema,
} from "@lootlog/schema/settings-documents";

export class PreferencesGroup extends HttpApiGroup.make("preferences").add(
  HttpApiEndpoint.get("getPreferences", "/preferences", {
    query: SettingsDocumentsQuerySchema,
    success: SettingsDocumentsResponseSchema,
    error: [400, 403].map((status) =>
      HttpErrorResponse.pipe(HttpApiSchema.status(status)),
    ),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getPreferences")
    .annotate(OpenApi.Summary, "Get effective settings for multiple domains"),
  HttpApiEndpoint.get("getGuildPreferences", "/preferences/guilds", {
    query: GuildSettingsDocumentsQuerySchema,
    success: GuildSettingsDocumentsResponseSchema,
    error: [400, 403].map((status) =>
      HttpErrorResponse.pipe(HttpApiSchema.status(status)),
    ),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getGuildPreferences")
    .annotate(
      OpenApi.Summary,
      "Get guild-scoped settings for several guilds in one request",
    ),
  HttpApiEndpoint.patch("patchPreferences", "/preferences", {
    payload: PatchSettingsDocumentsSchema,
    success: SettingsDocumentsResponseSchema,
    error: [400, 403, 409].map((status) =>
      HttpErrorResponse.pipe(HttpApiSchema.status(status)),
    ),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "patchPreferences")
    .annotate(OpenApi.Summary, "Atomically patch settings in multiple domains"),
) {}
