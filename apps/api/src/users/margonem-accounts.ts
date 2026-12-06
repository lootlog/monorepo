import { desc, sql, type SQL } from "drizzle-orm";
import { Effect } from "effect";
import { GameVersion } from "@lootlog/schema/game-version";
import type { MargonemAccountVerifiedV1 } from "@lootlog/protocol/rabbit/events";
import type { ApiDatabaseValue as Database } from "#src/database/drizzle/database";
import { userMargonemAccountTable } from "#src/database/drizzle/user.schema";

export const recordMargonemAccountVerification = (
  database: Database,
  event: MargonemAccountVerifiedV1,
) =>
  database
    .insert(userMargonemAccountTable)
    .values({
      userId: event.userId,
      gameVersion: event.gameVersion ?? GameVersion.PL,
      accountId: event.accountId,
      verifiedAt: new Date(event.verifiedAt),
    })
    .onConflictDoUpdate({
      target: [
        userMargonemAccountTable.userId,
        userMargonemAccountTable.gameVersion,
        userMargonemAccountTable.accountId,
      ],
      set: {
        verifiedAt: sql`GREATEST(${userMargonemAccountTable.verifiedAt}, excluded."verifiedAt")`,
      },
    })
    .pipe(Effect.asVoid);

export const currentMargonemAccountPlayers = (
  database: Database,
  where?: SQL,
) =>
  database
    .selectDistinctOn(
      [
        userMargonemAccountTable.gameVersion,
        userMargonemAccountTable.accountId,
      ],
      {
        gameVersion: userMargonemAccountTable.gameVersion,
        accountId: userMargonemAccountTable.accountId,
        userId: userMargonemAccountTable.userId,
      },
    )
    .from(userMargonemAccountTable)
    .where(where)
    .orderBy(
      userMargonemAccountTable.gameVersion,
      userMargonemAccountTable.accountId,
      desc(userMargonemAccountTable.verifiedAt),
    )
    .as("currentMargonemAccountPlayers");
