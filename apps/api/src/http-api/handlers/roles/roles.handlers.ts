import { RolesData } from "#src/guilds/roles-data";
import type { GuildWorkspaceOperationError } from "#src/guilds/guild-workspace-access";
import { Effect } from "effect";
import { AccessRequirement } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import {
  RolesResponse,
  RoleResponse,
  type UpdateRolePermissionsRequest,
} from "#src/contracts/roles/schemas";
import {
  requireGuild,
  decode,
  toGuildWorkspaceHttpResponse,
} from "../../access/guild-workspace.access.js";
import { HttpApiBuilder } from "effect/http-api";
import { LootlogApi } from "../../lootlog-api.js";

const rolesData = <A>(
  operation: (
    service: RolesData["Service"],
  ) => Effect.Effect<A, GuildWorkspaceOperationError>,
) => Effect.flatMap(RolesData, operation);

export const updateGuildRole = Effect.fn("updateGuildRole")(function* (
  guildId: string,
  roleId: string,
  payload: UpdateRolePermissionsRequest,
) {
  const access = yield* requireGuild(guildId, {
    anyOf: AccessRequirement.ADMINISTER,
  });

  const value = yield* rolesData((service) =>
    service.updateRole(access.discordId, access.guildId, roleId, payload),
  );

  return yield* decode(RoleResponse, value);
});

const getGuildRoles = Effect.fn("getGuildRoles")(function* (guildId: string) {
  const access = yield* requireGuild(guildId, [Capability.LOOTLOG_ACCESS]);

  const value = yield* rolesData((service) => service.getRoles(access.guildId));

  return yield* decode(RolesResponse, value);
});

export const RolesHandlers = HttpApiBuilder.group(
  LootlogApi,
  "roles",
  (handlers) =>
    handlers
      .handle("getGuildRoles", ({ params }) =>
        toGuildWorkspaceHttpResponse(getGuildRoles(params.guildId)),
      )
      .handle("updateGuildRole", ({ params, payload }) =>
        toGuildWorkspaceHttpResponse(
          updateGuildRole(params.guildId, params.roleId, payload),
        ),
      ),
);
