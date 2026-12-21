import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  lootTable,
  lootNpcTable,
  npcSnapshotTable,
  organizationLootRecordTable,
  lootPlayerTable,
  playerSnapshotTable,
} from "#src/database/drizzle/loot.schema";
import { organizationLootRecordFactsOf } from "#src/loots/loot-record-facts";
import { userMargonemAccountTable } from "#src/database/drizzle/user.schema";

export const seedWinningFight = Effect.fnUntraced(function* (
  db: ApiDatabaseValue,
  guildId: string,
  world: string,
  now: Date,
) {
  yield* db.insert(lootTable).values({
    id: 1,
    gameVersion: "pl",
    uniqueId: "fight",
    world,
    source: "FIGHT",
    location: "Map",
    updatedAt: now,
    createdAt: now,
  });
  yield* db.insert(npcSnapshotTable).values({
    id: 1,
    name: "Hero",
    gameVersion: "pl",
    npcId: 73,
    type: "HERO",
    lvl: 80,
  });
  yield* db
    .insert(lootNpcTable)
    .values({ lootId: 1, npcSnapshotId: 1, runtimeNpcId: 88 });
  yield* db.insert(organizationLootRecordTable).values({
    guildId,
    lootId: 1,
    lootWorld: world,
    lootCreatedAt: now,
    updatedAt: now,
    ...organizationLootRecordFactsOf(1),
  });
  yield* db.insert(playerSnapshotTable).values({
    id: 1,
    accountId: 7,
    characterId: 8,
    world,
    name: "Player",
    snapshotHash: "snapshot",
  });
  yield* db.insert(lootPlayerTable).values({ lootId: 1, playerSnapshotId: 1 });
  yield* db
    .insert(userMargonemAccountTable)
    .values({ accountId: "7", userId: "user", verifiedAt: now });
});
