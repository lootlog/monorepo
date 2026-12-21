import { and, asc, desc, eq, exists, sql, type SQL } from "drizzle-orm";
import { type AnyPgColumn, QueryBuilder } from "drizzle-orm/pg-core";
import {
  battleWarriorFilters,
  battleWarriors,
  type battles,
} from "#src/database/schema";

export const selectedWarriorOrder = (
  battlesRef: typeof battles,
  warriors: { originalId: AnyPgColumn } = battleWarriors,
) => [
  desc(eq(warriors.originalId, battlesRef.characterId)),
  asc(warriors.originalId),
];

const query = new QueryBuilder();

export const warriorExists = (
  battlesRef: typeof battles,
  ...conditions: (SQL | undefined)[]
) =>
  exists(
    query
      .select({ one: sql`1` })
      .from(battleWarriorFilters)
      .where(
        and(
          eq(battleWarriorFilters.userId, battlesRef.userId),
          eq(battleWarriorFilters.battleId, battlesRef.id),
          ...conditions,
        ),
      )
      .offset(0),
  );
