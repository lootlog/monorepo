import { and, eq, exists, sql, type SQL } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { battleWarriorFilters, type battles } from "#src/database/schema";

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
