import { and, desc, eq, ne } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  userPremiumAuditTable,
  userSettingsTable,
} from "#src/database/drizzle/user.schema";

interface PremiumChange {
  readonly userId: string;
  readonly operatorUserId: string;
  readonly granted: boolean;
}

export const makeUserPremium = (database: typeof ApiDatabase.Service) => ({
  holders: database
    .select({ userId: userSettingsTable.userId })
    .from(userSettingsTable)
    .where(eq(userSettingsTable.premium, true))
    .pipe(Effect.map((rows) => rows.map((row) => row.userId))),
  get: Effect.fn("getUserPremium")(function* (userId: string) {
    const rows = yield* database
      .select({
        granted: userSettingsTable.premium,
        entry: userPremiumAuditTable,
      })
      .from(userSettingsTable)
      .leftJoin(
        userPremiumAuditTable,
        eq(userPremiumAuditTable.userId, userSettingsTable.userId),
      )
      .where(eq(userSettingsTable.userId, userId))
      .orderBy(desc(userPremiumAuditTable.id))
      .limit(10);

    return {
      granted: rows[0]?.granted ?? false,
      history: rows.flatMap(({ entry }) =>
        entry
          ? [
              {
                id: entry.id,
                operatorUserId: entry.operatorUserId,
                granted: entry.granted,
                at: entry.createdAt.toISOString(),
              },
            ]
          : [],
      ),
    };
  }),
  set: (change: PremiumChange) =>
    database.transaction((transaction) =>
      Effect.gen(function* () {
        const updatedAt = new Date(yield* Clock.currentTimeMillis);

        const state = {
          premium: change.granted,
          interactiveThemeActive: false,
          updatedAt,
        };

        const changed = ne(userSettingsTable.premium, change.granted);

        const [updated] = change.granted
          ? yield* transaction
              .insert(userSettingsTable)
              .values({ userId: change.userId, ...state })
              .onConflictDoUpdate({
                target: userSettingsTable.userId,
                set: state,
                setWhere: changed,
              })
              .returning({ id: userSettingsTable.id })
          : yield* transaction
              .update(userSettingsTable)
              .set(state)
              .where(and(eq(userSettingsTable.userId, change.userId), changed))
              .returning({ id: userSettingsTable.id });

        if (updated)
          yield* transaction.insert(userPremiumAuditTable).values(change);
      }),
    ),
});
