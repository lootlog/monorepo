import { desc, eq, ne } from "drizzle-orm";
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
    const [current] = yield* database
      .select({ granted: userSettingsTable.premium })
      .from(userSettingsTable)
      .where(eq(userSettingsTable.userId, userId));

    const changes = yield* database
      .select()
      .from(userPremiumAuditTable)
      .where(eq(userPremiumAuditTable.userId, userId))
      .orderBy(desc(userPremiumAuditTable.id))
      .limit(10);

    return {
      granted: current?.granted ?? false,
      history: changes.map(({ id, operatorUserId, granted, createdAt }) => ({
        id,
        operatorUserId,
        granted,
        at: createdAt.toISOString(),
      })),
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

        const [updated] = yield* transaction
          .insert(userSettingsTable)
          .values({ userId: change.userId, ...state })
          .onConflictDoUpdate({
            target: userSettingsTable.userId,
            set: state,
            setWhere: ne(userSettingsTable.premium, change.granted),
          })
          .returning({ id: userSettingsTable.id });

        if (updated)
          yield* transaction.insert(userPremiumAuditTable).values(change);
      }),
    ),
});
