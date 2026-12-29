import type { ApiDatabase } from "#src/database/drizzle/database";
import { apiKeyOrganizationFilter } from "#src/runtime/auth/organization-scope";
import { Effect } from "effect";
import {
  AccessRequirement,
  capabilitiesGrantingAny,
  createAccessPolicy,
  memberCapabilities,
} from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import {
  type SQL,
  and,
  arrayOverlaps,
  eq,
  inArray,
  isNotNull,
  or,
  sql,
} from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import {
  guildTable,
  memberTable,
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import { operationalGuild } from "#src/guilds/organization-operational";

export const roleGrantsAny = (permissions: readonly Capability[]) =>
  arrayOverlaps(roleTable.permissions, capabilitiesGrantingAny(permissions));

export const isActiveMember = (
  member: Pick<typeof memberTable.$inferSelect, "active" | "globalUserId">,
) => member.active && member.globalUserId !== null;

export const activeMemberWhere = (user?: SQL) =>
  and(user, eq(memberTable.active, true), isNotNull(memberTable.globalUserId));

const activeMember = (discordId: string) =>
  activeMemberWhere(eq(memberTable.userId, discordId));

export const activeMembersWhere = (discordIds: ReadonlyArray<string>) =>
  activeMemberWhere(inArray(memberTable.userId, [...discordIds]));

export const activeGuildMemberJoin = (
  discordId: string,
  guildId: AnyPgColumn | string = guildTable.id,
) => and(eq(memberTable.guildId, guildId), activeMember(discordId));

type MemberQueryDatabase = Pick<typeof ApiDatabase.Service, "select">;

export const selectActiveGuildMembers = (
  database: MemberQueryDatabase,
  discordId: string,
  guildIds: ReadonlyArray<string>,
) =>
  guildIds.length === 0
    ? Effect.succeed([])
    : database
        .select()
        .from(memberTable)
        .where(
          and(
            inArray(memberTable.guildId, [...guildIds]),
            activeMember(discordId),
          ),
        );

export const findActiveGuildMember = (
  database: MemberQueryDatabase,
  discordId: string,
  guildId: string,
) =>
  database
    .select()
    .from(memberTable)
    .where(activeGuildMemberJoin(discordId, guildId))
    .limit(1)
    .pipe(Effect.map((rows) => rows[0]));

export const selectAccessibleGuilds = (
  database: typeof ApiDatabase.Service,
  discordId: string,
  permissions: ReadonlyArray<Capability> = [Capability.LOOTLOG_ACCESS],
) =>
  accessibleGuildsQuery(database, discordId, permissions).pipe(Effect.flatten);

export const accessibleGuildsQuery = (
  database: typeof ApiDatabase.Service,
  discordId: string,
  permissions: ReadonlyArray<Capability>,
) =>
  Effect.map(apiKeyOrganizationFilter(guildTable.id), (keyScope) => {
    const roleGrantedGuildIds = database
      .select({ guildId: memberTable.guildId })
      .from(memberTable)
      .innerJoin(memberToRoleTable, eq(memberToRoleTable.A, memberTable.id))
      .innerJoin(roleTable, eq(roleTable.id, memberToRoleTable.B))
      .where(and(activeMember(discordId), roleGrantsAny(permissions)));

    return database
      .select({ guild: guildTable })
      .from(guildTable)
      .where(
        and(
          keyScope,
          operationalGuild,
          or(
            eq(guildTable.ownerId, discordId),
            sql`${guildTable.id} = any(array(${roleGrantedGuildIds}))`,
          ),
        ),
      );
  });

export const selectGuildIdsGrantingPermissions = (
  database: typeof ApiDatabase.Service,
  discordIds: ReadonlyArray<string>,
  guilds: ReadonlyArray<{ id: string; ownerId: string }>,
  permissions: ReadonlyArray<Capability>,
) =>
  Effect.gen(function* () {
    const granted = new Map<string, Set<string>>();

    const grant = (discordId: string, guildId: string) => {
      const guildIds = granted.get(discordId) ?? new Set<string>();
      guildIds.add(guildId);

      granted.set(discordId, guildIds);
    };

    const requested = new Set(discordIds);

    for (const guild of guilds) {
      if (requested.has(guild.ownerId)) grant(guild.ownerId, guild.id);
    }

    if (requested.size === 0 || guilds.length === 0) return granted;

    const rows = yield* database
      .selectDistinct({
        discordId: memberTable.userId,
        guildId: memberTable.guildId,
      })
      .from(memberTable)
      .innerJoin(memberToRoleTable, eq(memberToRoleTable.A, memberTable.id))
      .innerJoin(roleTable, eq(roleTable.id, memberToRoleTable.B))
      .where(
        and(
          activeMembersWhere([...requested]),
          inArray(
            memberTable.guildId,
            guilds.map(({ id }) => id),
          ),
          roleGrantsAny(permissions),
        ),
      );

    for (const row of rows) grant(row.discordId, row.guildId);

    return granted;
  });

export type GuildRole = Pick<
  typeof roleTable.$inferSelect,
  "permissions" | "lvlRangeFrom" | "lvlRangeTo"
>;

export const guildRoleColumns = {
  permissions: roleTable.permissions,
  lvlRangeFrom: roleTable.lvlRangeFrom,
  lvlRangeTo: roleTable.lvlRangeTo,
};

export const groupGuildRoles = <
  Row extends { guildId: string; role: GuildRole | null },
>(
  rows: readonly Row[],
) => {
  const groups: { first: Row; roles: GuildRole[] }[] = [];

  for (const group of Map.groupBy(rows, (row) => row.guildId).values()) {
    const [first] = group;

    if (first)
      groups.push({
        first,
        roles: group.flatMap(({ role }) => (role ? [role] : [])),
      });
  }

  return groups;
};

export const guildAccessById = (
  rows: ReadonlyArray<{
    guildId: string;
    ownerId: string;
    role: GuildRole | null;
  }>,
  viewerId: string,
) => {
  const access = new Map<
    string,
    { roles: GuildRole[]; capabilities: Capability[]; administers: boolean }
  >();

  for (const { first, roles } of groupGuildRoles(rows)) {
    const capabilities = memberCapabilities({
      ownerId: first.ownerId,
      viewerId,
      roles,
    });

    access.set(first.guildId, {
      roles,
      capabilities,
      administers: createAccessPolicy({ capabilities }).allowsAny(
        AccessRequirement.ADMINISTER,
      ),
    });
  }

  return access;
};

export const selectAccessibleGuildRoleRows = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  discordId: string,
  permissions: ReadonlyArray<Capability>,
) {
  const accessible = database
    .$with("accessible_guilds")
    .as(yield* accessibleGuildsQuery(database, discordId, permissions));

  return yield* database
    .with(accessible)
    .select({
      guildId: accessible.guild.id,
      ownerId: accessible.guild.ownerId,
      name: accessible.guild.name,
      role: guildRoleColumns,
    })
    .from(accessible)
    .leftJoin(
      memberTable,
      activeGuildMemberJoin(discordId, accessible.guild.id),
    )
    .leftJoin(memberToRoleTable, eq(memberToRoleTable.A, memberTable.id))
    .leftJoin(roleTable, eq(memberToRoleTable.B, roleTable.id));
});

export const selectAccessibleGuildRoles = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  discordId: string,
  permissions: ReadonlyArray<Capability>,
) {
  const rows = yield* selectAccessibleGuildRoleRows(
    database,
    discordId,
    permissions,
  );

  return guildAccessById(rows, discordId);
});
