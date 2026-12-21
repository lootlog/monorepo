import { and, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  lootTable as loot,
  lootPlayerTable as party,
  lootNpcTable as npc,
  organizationLootRecordTable as record,
  playerSnapshotTable as player,
} from "#src/database/drizzle/loot.schema";
import { userMargonemAccountTable as owner } from "#src/database/drizzle/user.schema";

export const verifiedParty = Effect.fnUntraced(function* (
  db: ApiDatabaseValue,
  guildId: string,
  world: string,
  runtimeId: number,
  killedAt: Date,
) {
  const hits = yield* db
    .selectDistinct({ id: record.lootId })
    .from(record)
    .innerJoin(loot, eq(loot.id, record.lootId))
    .innerJoin(npc, eq(npc.lootId, loot.id))
    .where(
      and(
        eq(record.guildId, guildId),
        eq(record.lootWorld, world),
        eq(loot.world, world),
        eq(loot.source, "FIGHT"),
        isNull(record.archivedAt),
        eq(npc.runtimeNpcId, runtimeId),
        gte(record.lootCreatedAt, new Date(killedAt.getTime() - 15000)),
        lte(record.lootCreatedAt, new Date(killedAt.getTime() + 15000)),
      ),
    )
    .limit(2);

  if (hits.length !== 1 || !hits[0]) return;

  const rows = yield* db
    .select({ account: player.accountId, userId: owner.userId })
    .from(party)
    .innerJoin(loot, eq(loot.id, party.lootId))
    .innerJoin(player, eq(player.id, party.playerSnapshotId))
    .leftJoin(
      owner,
      and(
        eq(owner.accountId, sql`${player.accountId}::text`),
        eq(owner.gameVersion, loot.gameVersion),
        lte(owner.verifiedAt, killedAt),
      ),
    )
    .where(and(eq(party.lootId, hits[0].id), eq(player.world, world)));

  const winners = new Set<string>();
  let complete = rows.length > 0;

  for (const [account, claims] of Map.groupBy(rows, (row) => row.account)) {
    const users = new Set(claims.map((row) => row.userId));
    const user = claims[0]?.userId;

    if (account <= 0 || !user || users.size !== 1) complete = false;
    else winners.add(user);
  }

  return { winners, complete };
});
