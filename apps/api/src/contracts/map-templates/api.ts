import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import {
  MapTemplateResponseSchema,
  CreateMapTemplateSchema,
} from "#src/map-templates/map-template.schema";
import {
  MapTemplateOrganizationPath,
  MapTemplatePath,
  MapTemplatesResponse,
} from "./schemas.js";
import { StatusOk } from "#src/contracts/shared";

export class MapTemplatesGroup extends HttpApiGroup.make("map-templates").add(
  HttpApiEndpoint.get("getMapTemplates", "/guilds/:guildId/map-templates", {
    params: MapTemplateOrganizationPath,
    success: MapTemplatesResponse,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getMapTemplates")
    .annotate(OpenApi.Summary, "Get map templates"),
  HttpApiEndpoint.post("createMapTemplate", "/guilds/:guildId/map-templates", {
    params: MapTemplateOrganizationPath,
    payload: CreateMapTemplateSchema,
    success: MapTemplateResponseSchema.pipe(HttpApiSchema.status(201)),
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "createMapTemplate")
    .annotate(OpenApi.Summary, "Create map template"),
  HttpApiEndpoint.put(
    "updateMapTemplate",
    "/guilds/:guildId/map-templates/:templateId",
    {
      params: MapTemplatePath,
      payload: CreateMapTemplateSchema,
      success: MapTemplateResponseSchema,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "updateMapTemplate")
    .annotate(OpenApi.Summary, "Update map template"),
  HttpApiEndpoint.delete(
    "deleteMapTemplate",
    "/guilds/:guildId/map-templates/:templateId",
    {
      params: MapTemplatePath,
      success: StatusOk,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "deleteMapTemplate")
    .annotate(OpenApi.Summary, "Delete map template"),
) {}
