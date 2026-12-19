import { Capability } from "@lootlog/schema/permissions";
import {
  createAccessPolicy,
  memberCapabilities,
} from "@lootlog/domain/access-policy";
import { and, eq, or, sql } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { organizationLootRecordTable } from "#src/database/drizzle/loot.schema";
import type { guildTable } from "#src/database/drizzle/organization.schema";
import {
  groupGuildRoles,
  selectAccessibleGuildRoleRows,
  type GuildRole,
} from "#src/members/member-access-query";
import { buildLootNpcVisibilityCondition } from "#src/loots/loot-visibility";

export type UserLootScope = {
  guild: Pick<typeof guildTable.$inferSelect, "id" | "name" | "ownerId">;
  roles: ReadonlyArray<GuildRole>;
};

export const loadUserLootScopes = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  discordId: string,
) {
  const rows = yield* selectAccessibleGuildRoleRows(database, discordId, [
    Capability.LOOTLOG_ACCESS,
  ]);

  return groupGuildRoles(rows).map(({ first, roles }): UserLootScope => ({
    guild: { id: first.guildId, ownerId: first.ownerId, name: first.name },
    roles,
  }));
});

export const userLootScopeAccess = (
  { guild, roles }: UserLootScope,
  discordId: string,
) => {
  const permissions = memberCapabilities({
    ownerId: guild.ownerId,
    viewerId: discordId,
    roles,
  });

  const policy = createAccessPolicy({ capabilities: permissions });

  return policy.allows(Capability.LOOTLOG_LOOTS_READ)
    ? { permissions, policy }
    : undefined;
};

export const buildUserLootRecordCondition = (
  scopes: ReadonlyArray<UserLootScope>,
  discordId: string,
) =>
  or(
    ...scopes.flatMap((scope) => {
      const access = userLootScopeAccess(scope, discordId);

      return access
        ? [
            and(
              eq(organizationLootRecordTable.guildId, scope.guild.id),
              buildLootNpcVisibilityCondition(
                organizationLootRecordTable.npcVisibility,
                access.permissions,
                scope.roles,
              ),
            ),
          ]
        : [];
    }),
  ) ?? sql`false`;
