import { roleGrantsAny } from "./member-access-query.js";
import { Capability } from "@lootlog/schema/permissions";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { desc, eq, inArray, getTableColumns, type SQL } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";

const hydrateRoles = <Fields extends Record<string, AnyPgColumn | SQL>>(
  fields: Fields,
) =>
  Effect.fnUntraced(function* <Member extends { id: number }>(
    database: typeof ApiDatabase.Service,
    members: Member[],
  ) {
    if (members.length === 0) return [];

    const roles = yield* database
      .select({ memberId: memberToRoleTable.A, role: fields })
      .from(memberToRoleTable)
      .innerJoin(roleTable, eq(memberToRoleTable.B, roleTable.id))
      .where(
        inArray(
          memberToRoleTable.A,
          members.map(({ id }) => id),
        ),
      )
      .orderBy(desc(roleTable.position));

    const rolesByMember = Map.groupBy(roles, ({ memberId }) => memberId);

    return members.map((member) => ({
      ...member,
      roles: (rolesByMember.get(member.id) ?? []).map(({ role }) => role),
    }));
  });

export const hydrateMemberRoles = hydrateRoles(getTableColumns(roleTable));

export const hydrateDisplayRoles = hydrateRoles({
  id: roleTable.id,
  name: roleTable.name,
  color: roleTable.color,
  position: roleTable.position,
});

export const hydrateSummaryRoles = hydrateRoles({
  color: roleTable.color,
  position: roleTable.position,
  grantsAccess: roleGrantsAny([Capability.LOOTLOG_ACCESS]),
});
