import type { ProfessionEnum } from "@lootlog/schema/loot";
import {
  and,
  asc,
  count,
  desc,
  eq,
  getColumns,
  inArray,
  isNull,
  sql,
} from "drizzle-orm";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  itemSnapshotTable,
  lootCommentTable,
  lootDrawTable,
  lootLikeTable,
  lootItemTable,
  lootMapPlayerTable,
  lootNpcTable,
  lootPlayerTable,
  lootSubmissionTable,
  lootTable,
  npcSnapshotTable,
  guildLootRecordTable,
  playerSnapshotTable,
} from "#src/database/drizzle/loot.schema";
import { memberTable } from "#src/database/drizzle/guild.schema";

const activeRecords = (guildId: string, ids: readonly number[]) =>
  and(
    eq(guildLootRecordTable.guildId, guildId),
    isNull(guildLootRecordTable.archivedAt),
    inArray(guildLootRecordTable.lootId, [...ids]),
  );

export const makeLootRowReads = (
  database: Pick<typeof ApiDatabase.Service, "select">,
) => {
  const selectLoots = (ids: ReadonlyArray<number>) =>
    database
      .select()
      .from(lootTable)
      .where(inArray(lootTable.id, [...ids]))
      .orderBy(desc(lootTable.id));

  const itemSnapshot = database
    .select()
    .from(itemSnapshotTable)
    .where(eq(itemSnapshotTable.id, lootItemTable.itemSnapshotId))
    .limit(1)
    .as("item_snapshot");

  const selectItems = (ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: lootItemTable.lootId,
        hid: lootItemTable.hid,
        instanceStat: lootItemTable.instanceStat,
        itemSnapshot: getColumns(itemSnapshot),
      })
      .from(lootItemTable)
      .innerJoinLateral(itemSnapshot, sql`true`)
      .where(inArray(lootItemTable.lootId, [...ids]))
      .orderBy(asc(lootItemTable.id));

  const playerSnapshot = database
    .select()
    .from(playerSnapshotTable)
    .where(eq(playerSnapshotTable.id, lootPlayerTable.playerSnapshotId))
    .limit(1)
    .as("player_snapshot");

  const selectPlayers = (ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: lootPlayerTable.lootId,
        lvl: lootPlayerTable.lvl,
        hpp: lootPlayerTable.hpp,
        playerSnapshot: getColumns(playerSnapshot),
      })
      .from(lootPlayerTable)
      .innerJoinLateral(playerSnapshot, sql`true`)
      .where(inArray(lootPlayerTable.lootId, [...ids]))
      .orderBy(asc(lootPlayerTable.id));

  const selectNpcs = (ids: ReadonlyArray<number>) =>
    database
      .select({ lootId: lootNpcTable.lootId, npcSnapshot: npcSnapshotTable })
      .from(lootNpcTable)
      .innerJoin(
        npcSnapshotTable,
        eq(npcSnapshotTable.id, lootNpcTable.npcSnapshotId),
      )
      .where(inArray(lootNpcTable.lootId, [...ids]))
      .orderBy(asc(lootNpcTable.id));

  const selectSubmissions = (guildId: string, ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: guildLootRecordTable.lootId,
        memberId: lootSubmissionTable.memberId,
        member: {
          id: memberTable.id,
          name: memberTable.name,
          avatar: memberTable.avatar,
          userId: memberTable.userId,
        },
      })
      .from(lootSubmissionTable)
      .innerJoin(
        guildLootRecordTable,
        eq(
          guildLootRecordTable.id,
          lootSubmissionTable.organizationLootRecordId,
        ),
      )
      .innerJoin(memberTable, eq(memberTable.id, lootSubmissionTable.memberId))
      .where(activeRecords(guildId, ids));

  const selectMapPlayers = (guildId: string, ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: guildLootRecordTable.lootId,
        accountId: playerSnapshotTable.accountId,
        characterId: playerSnapshotTable.characterId,
        name: playerSnapshotTable.name,
        prof: playerSnapshotTable.prof,
        icon: playerSnapshotTable.icon,
        lvl: lootMapPlayerTable.lvl,
      })
      .from(guildLootRecordTable)
      .innerJoin(
        lootMapPlayerTable,
        eq(
          lootMapPlayerTable.organizationLootRecordId,
          guildLootRecordTable.id,
        ),
      )
      .innerJoin(
        playerSnapshotTable,
        eq(playerSnapshotTable.id, lootMapPlayerTable.playerSnapshotId),
      )
      .where(activeRecords(guildId, ids))
      .orderBy(
        asc(playerSnapshotTable.accountId),
        asc(playerSnapshotTable.characterId),
        asc(playerSnapshotTable.id),
      );

  const selectCommentCounts = (guildId: string, ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: guildLootRecordTable.lootId,
        count: count(lootCommentTable.id),
      })
      .from(guildLootRecordTable)
      .leftJoin(
        lootCommentTable,
        eq(lootCommentTable.organizationLootRecordId, guildLootRecordTable.id),
      )
      .where(activeRecords(guildId, ids))
      .groupBy(guildLootRecordTable.lootId);

  const selectLikes = (guildId: string, ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: guildLootRecordTable.lootId,
        id: memberTable.id,
        name: memberTable.name,
        avatar: memberTable.avatar,
        userId: memberTable.userId,
      })
      .from(lootLikeTable)
      .innerJoin(
        guildLootRecordTable,
        eq(guildLootRecordTable.id, lootLikeTable.organizationLootRecordId),
      )
      .innerJoin(memberTable, eq(memberTable.id, lootLikeTable.memberId))
      .where(activeRecords(guildId, ids))
      .orderBy(asc(lootLikeTable.createdAt), asc(lootLikeTable.memberId));

  const selectStandingDraws = (guildId: string, ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: guildLootRecordTable.lootId,
        drawId: lootDrawTable.id,
        itemHid: lootDrawTable.itemHid,
        winnerName: sql<string>`${lootDrawTable.entrants} -> ${lootDrawTable.winnerIndex} ->> 'name'`,
        winnerProf: sql<ProfessionEnum | null>`${lootDrawTable.entrants} -> ${lootDrawTable.winnerIndex} ->> 'prof'`,
        winnerLvl: sql<
          number | null
        >`(${lootDrawTable.entrants} -> ${lootDrawTable.winnerIndex} ->> 'lvl')::int`,
      })
      .from(lootDrawTable)
      .innerJoin(
        guildLootRecordTable,
        eq(guildLootRecordTable.id, lootDrawTable.organizationLootRecordId),
      )
      .where(and(activeRecords(guildId, ids), isNull(lootDrawTable.voidedAt)))
      .orderBy(asc(lootDrawTable.id));

  return {
    selectLoots,
    selectItems,
    selectPlayers,
    selectNpcs,
    selectSubmissions,
    selectMapPlayers,
    selectCommentCounts,
    selectLikes,
    selectStandingDraws,
  } as const;
};
