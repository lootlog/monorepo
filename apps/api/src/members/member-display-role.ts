import { getMemberDisplayRole } from "@lootlog/domain/member-display-role";
import { desc, eq, inArray } from "drizzle-orm";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";

export const memberDisplayRolesQuery = (
  database: ApiDatabaseValue,
  memberIds: number[],
) =>
  database
    .select({
      memberId: memberToRoleTable.A,
      position: roleTable.position,
      color: roleTable.color,
    })
    .from(memberToRoleTable)
    .innerJoin(roleTable, eq(roleTable.id, memberToRoleTable.B))
    .where(inArray(memberToRoleTable.A, memberIds))
    .orderBy(desc(roleTable.position));

type MemberDisplayRole = Pick<
  typeof roleTable.$inferSelect,
  "position" | "color"
> & { memberId: number };

export const displayRolesByMember = (roles: MemberDisplayRole[]) => {
  const result = new Map<
    number,
    Array<{ position: number; color: number | null }>
  >();

  for (const [memberId, candidates] of Map.groupBy(
    roles,
    (role) => role.memberId,
  )) {
    const role = getMemberDisplayRole(candidates);

    if (role)
      result.set(memberId, [
        { position: role.position ?? 0, color: role.color },
      ]);
  }

  return result;
};
