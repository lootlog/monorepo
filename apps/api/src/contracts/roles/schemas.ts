import * as Schema from "effect/Schema";
import { CapabilitySchema } from "@lootlog/schema/permissions";
import { FiniteNumber, LevelFilter } from "@lootlog/schema/http-scalars";

export type RoleResponse = typeof RoleResponse.Type;

export const MemberRole = Schema.Struct({
  id: Schema.String,
  guildId: Schema.String,
  name: Schema.String,
  color: Schema.NullOr(FiniteNumber),
  position: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
  permissions: Schema.Array(CapabilitySchema),
  lvlRangeFrom: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
  lvlRangeTo: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
});

export const RoleResponse = MemberRole.annotate({
  identifier: "RoleResponseDto",
});

export type UpdateRolePermissionsRequest =
  typeof UpdateRolePermissionsRequest.Type;

export const UpdateRolePermissionsRequest = Schema.Struct({
  permissions: Schema.Array(CapabilitySchema),
  lvlRangeFrom: LevelFilter,
  lvlRangeTo: LevelFilter,
})
  .check(
    Schema.makeFilter((data) =>
      data.lvlRangeFrom <= data.lvlRangeTo
        ? undefined
        : {
            path: ["lvlRangeTo"],
            issue: "lvlRangeTo must not be less than lvlRangeFrom",
          },
    ),
  )
  .annotate({ identifier: "UpdateRolePermissionsDto" });

export type RoleOrganizationPath = typeof RoleOrganizationPath.Type;

export const RoleOrganizationPath = Schema.Struct({
  guildId: Schema.String.annotate({ examples: ["guild_123"] }),
});

export type RolesResponse = typeof RolesResponse.Type;

export const RolesResponse = Schema.Array(RoleResponse);

export type RolePath = typeof RolePath.Type;

export const RolePath = Schema.Struct({
  roleId: Schema.String.annotate({ examples: ["role_123"] }),
  guildId: Schema.String.annotate({ examples: ["guild_123"] }),
});
