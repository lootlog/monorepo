import type { ProfessionEnum } from "@lootlog/schema/loot";
import { and, asc, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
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
  organizationLootRecordTable,
  playerSnapshotTable,
} from "#src/database/drizzle/loot.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";

export const makeLootRowReads = (
  database: Pick<typeof ApiDatabase.Service, "select">,
) => {
  const selectLoots = (ids: ReadonlyArray<number>) =>
    database
      .select()
      .from(lootTable)
      .where(inArray(lootTable.id, [...ids]))
      .orderBy(desc(lootTable.id));

  const selectItems = (ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: lootItemTable.lootId,
        hid: lootItemTable.hid,
        instanceStat: lootItemTable.instanceStat,
        itemSnapshot: itemSnapshotTable,
      })
      .from(lootItemTable)
      .innerJoin(
        itemSnapshotTable,
        eq(itemSnapshotTable.id, lootItemTable.itemSnapshotId),
      )
      .where(inArray(lootItemTable.lootId, [...ids]))
      .orderBy(asc(lootItemTable.id));

  const selectPlayers = (ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: lootPlayerTable.lootId,
        lvl: lootPlayerTable.lvl,
        hpp: lootPlayerTable.hpp,
        playerSnapshot: playerSnapshotTable,
      })
      .from(lootPlayerTable)
      .innerJoin(
        playerSnapshotTable,
        eq(playerSnapshotTable.id, lootPlayerTable.playerSnapshotId),
      )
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
        lootId: organizationLootRecordTable.lootId,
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
        organizationLootRecordTable,
        eq(
          organizationLootRecordTable.id,
          lootSubmissionTable.organizationLootRecordId,
        ),
      )
      .innerJoin(memberTable, eq(memberTable.id, lootSubmissionTable.memberId))
      .where(
        and(
          eq(organizationLootRecordTable.guildId, guildId),
          isNull(organizationLootRecordTable.archivedAt),
          inArray(organizationLootRecordTable.lootId, [...ids]),
        ),
      );

  const selectMapPlayers = (guildId: string, ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: organizationLootRecordTable.lootId,
        accountId: playerSnapshotTable.accountId,
        characterId: playerSnapshotTable.characterId,
        name: playerSnapshotTable.name,
        prof: playerSnapshotTable.prof,
        icon: playerSnapshotTable.icon,
        lvl: lootMapPlayerTable.lvl,
      })
      .from(organizationLootRecordTable)
      .innerJoin(
        lootMapPlayerTable,
        eq(
          lootMapPlayerTable.organizationLootRecordId,
          organizationLootRecordTable.id,
        ),
      )
      .innerJoin(
        playerSnapshotTable,
        eq(playerSnapshotTable.id, lootMapPlayerTable.playerSnapshotId),
      )
      .where(
        and(
          eq(organizationLootRecordTable.guildId, guildId),
          isNull(organizationLootRecordTable.archivedAt),
          inArray(organizationLootRecordTable.lootId, [...ids]),
        ),
      )
      .orderBy(
        asc(playerSnapshotTable.accountId),
        asc(playerSnapshotTable.characterId),
        asc(playerSnapshotTable.id),
      );

  const selectCommentCounts = (guildId: string, ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: organizationLootRecordTable.lootId,
        count: count(lootCommentTable.id),
      })
      .from(organizationLootRecordTable)
      .leftJoin(
        lootCommentTable,
        eq(
          lootCommentTable.organizationLootRecordId,
          organizationLootRecordTable.id,
        ),
      )
      .where(
        and(
          eq(organizationLootRecordTable.guildId, guildId),
          isNull(organizationLootRecordTable.archivedAt),
          inArray(organizationLootRecordTable.lootId, [...ids]),
        ),
      )
      .groupBy(organizationLootRecordTable.lootId);

  const selectLikes = (guildId: string, ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: organizationLootRecordTable.lootId,
        id: memberTable.id,
        name: memberTable.name,
        avatar: memberTable.avatar,
        userId: memberTable.userId,
      })
      .from(lootLikeTable)
      .innerJoin(
        organizationLootRecordTable,
        eq(
          organizationLootRecordTable.id,
          lootLikeTable.organizationLootRecordId,
        ),
      )
      .innerJoin(memberTable, eq(memberTable.id, lootLikeTable.memberId))
      .where(
        and(
          eq(organizationLootRecordTable.guildId, guildId),
          isNull(organizationLootRecordTable.archivedAt),
          inArray(organizationLootRecordTable.lootId, [...ids]),
        ),
      )
      .orderBy(asc(lootLikeTable.createdAt), asc(lootLikeTable.memberId));

  const selectStandingDraws = (guildId: string, ids: ReadonlyArray<number>) =>
    database
      .select({
        lootId: organizationLootRecordTable.lootId,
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
        organizationLootRecordTable,
        eq(
          organizationLootRecordTable.id,
          lootDrawTable.organizationLootRecordId,
        ),
      )
      .where(
        and(
          eq(organizationLootRecordTable.guildId, guildId),
          isNull(organizationLootRecordTable.archivedAt),
          inArray(organizationLootRecordTable.lootId, [...ids]),
          isNull(lootDrawTable.voidedAt),
        ),
      )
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
