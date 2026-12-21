import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, OpenApi } from "effect/http-api";
import {
  RolesResponse,
  RoleOrganizationPath,
  RoleResponse,
  RolePath,
  UpdateRolePermissionsRequest,
} from "./schemas.js";

export class RolesGroup extends apiGroup("roles")
  .add(
    HttpApiEndpoint.get("getGuildRoles", "/guilds/:guildId/roles", {
      params: RoleOrganizationPath,
      success: RolesResponse,
      error: httpErrors(403),
    }).annotate(OpenApi.Summary, "Get guild roles"),
    HttpApiEndpoint.patch(
      "updateGuildRole",
      "/guilds/:guildId/roles/:roleId/permissions",
      {
        params: RolePath,
        payload: UpdateRolePermissionsRequest,
        success: RoleResponse,
        error: httpErrors(403, 404),
      },
    ).annotate(OpenApi.Summary, "Update role permissions"),
  )
  .middleware(BearerSecurityMiddleware) {}
