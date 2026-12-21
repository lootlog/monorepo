import { apiGroup, BearerSecurityMiddleware } from "#src/contracts/api-shared";
import { HttpApiEndpoint, HttpApiSchema, OpenApi } from "effect/http-api";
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

export class MapTemplatesGroup extends apiGroup("map-templates")
  .add(
    HttpApiEndpoint.get("getMapTemplates", "/guilds/:guildId/map-templates", {
      params: MapTemplateOrganizationPath,
      success: MapTemplatesResponse,
    }).annotate(OpenApi.Summary, "Get map templates"),
    HttpApiEndpoint.post(
      "createMapTemplate",
      "/guilds/:guildId/map-templates",
      {
        params: MapTemplateOrganizationPath,
        payload: CreateMapTemplateSchema,
        success: MapTemplateResponseSchema.pipe(HttpApiSchema.status(201)),
      },
    ).annotate(OpenApi.Summary, "Create map template"),
    HttpApiEndpoint.put(
      "updateMapTemplate",
      "/guilds/:guildId/map-templates/:templateId",
      {
        params: MapTemplatePath,
        payload: CreateMapTemplateSchema,
        success: MapTemplateResponseSchema,
      },
    ).annotate(OpenApi.Summary, "Update map template"),
    HttpApiEndpoint.delete(
      "deleteMapTemplate",
      "/guilds/:guildId/map-templates/:templateId",
      {
        params: MapTemplatePath,
        success: StatusOk,
      },
    ).annotate(OpenApi.Summary, "Delete map template"),
  )
  .middleware(BearerSecurityMiddleware) {}
