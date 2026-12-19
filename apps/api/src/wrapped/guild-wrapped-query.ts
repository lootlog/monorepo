import { WRAPPED_NIGHT } from "@lootlog/domain/wrapped";
import type { WrappedYearRange } from "@lootlog/schema/wrapped";
import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  isNull,
  min,
  ne,
  sql,
  type SQL,
} from "drizzle-orm";

import {
  guildKillBucketTable as guildBucket,
  memberKillBucketTable as memberBucket,
} from "#src/database/drizzle/kill-statistics.schema";
import {
  itemSnapshotTable as item,
  lootItemTable as lootItem,
  lootPlayerTable as lootPlayer,
  organizationLootRecordTable as record,
  playerSnapshotTable as player,
} from "#src/database/drizzle/loot.schema";
import {
  buildKillStatsCondition,
  type KillStatsFilter,
} from "#src/kills/kill-stats.repository";
import { statsLocalTime } from "#src/kills/kill-stats-period";
import { lootRarityCondition } from "#src/loots/loot-record-facts";
import { inIntArray } from "#src/shared/sql-array";
import {
  bucketsInYear,
  latestCharacterName,
  lootInYear,
  sumOfKills,
  wrappedLootHours,
  wrappedLootIds,
  type LootSelection,
  type WrappedDatabase,
} from "./user-wrapped-query.js";

const LOCAL_DATE = sql.raw(`'YYYY-MM-DD'`);

const recordInYear = (range: WrappedYearRange) =>
  and(
    isNull(record.archivedAt),
    lootInYear(range, record.lootCreatedAt, record.lootWorld),
  );

interface OrganizationSelection {
  guildId: string;
  range: WrappedYearRange;
  visibility: SQL | undefined;
}

const visibleRecords = (options: OrganizationSelection) =>
  and(
    eq(record.guildId, options.guildId),
    recordInYear(options.range),
    options.visibility,
  );

export const buildOrganizationLegendLootIdsQuery = (
  database: WrappedDatabase,
  options: OrganizationSelection,
) =>
  database
    .select({ lootId: record.lootId })
    .from(record)
    .where(
      and(
        visibleRecords(options),
        lootRarityCondition(record.lootRarityMask, ["LEGENDARY"]),
      ),
    );

export const buildGuildLootHoursQuery = (
  database: WrappedDatabase,
  options: OrganizationSelection,
) => {
  const fields = wrappedLootHours(record.lootCreatedAt);

  const rare = lootRarityCondition(record.lootRarityMask, [
    "HEROIC",
    "LEGENDARY",
  ]);

  return database
    .select({
      ...fields,
      rareIds: wrappedLootIds(rare).as("rare_ids"),
    })
    .from(record)
    .innerJoin(lootItem, eq(lootItem.lootId, record.lootId))
    .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
    .where(visibleRecords(options))
    .groupBy(fields.hour);
};

export const buildOrganizationLootCountsQuery = (
  database: WrappedDatabase,
  range: WrappedYearRange,
) =>
  database
    .select({ guildId: record.guildId, loots: count() })
    .from(record)
    .where(recordInYear(range))
    .groupBy(record.guildId);

export const buildWrappedPartiesQuery = (
  database: WrappedDatabase,
  lootIds: readonly number[],
) =>
  database
    .select({
      lootId: lootPlayer.lootId,
      accountId: player.accountId,
      world: player.world,
      characterId: player.characterId,
      name: latestCharacterName(player),
    })
    .from(lootPlayer)
    .innerJoin(player, eq(player.id, lootPlayer.playerSnapshotId))
    .where(inIntArray(lootPlayer.lootId, lootIds));

export const buildWrappedSocialiteQuery = (
  database: WrappedDatabase,
  selected: LootSelection,
) => {
  const participants = database.$with("participants").as(
    database
      .select({
        lootId: lootPlayer.lootId,
        world: player.world,
        characterId: player.characterId,
        accountId: player.accountId,
      })
      .from(lootPlayer)
      .innerJoin(player, eq(player.id, lootPlayer.playerSnapshotId))
      .where(selected(lootPlayer.lootId)),
  );

  const mate = database
    .select({
      lootId: participants.lootId,
      characterId: participants.characterId,
    })
    .from(participants)
    .as("mate");

  const teammates = countDistinct(mate.characterId);

  const socialites = database.$with("socialites").as(
    database
      .select({
        world: participants.world,
        characterId: participants.characterId,
        accountId: sql<number>`max(${participants.accountId})`.as("account_id"),
        teammates: teammates.as("teammates"),
      })
      .from(participants)
      .innerJoin(
        mate,
        and(
          eq(mate.lootId, participants.lootId),
          ne(mate.characterId, participants.characterId),
        ),
      )
      .groupBy(participants.world, participants.characterId)
      .orderBy(desc(teammates))
      .limit(1),
  );

  return database
    .with(participants, socialites)
    .select({
      name: latestCharacterName(socialites),
      teammates: socialites.teammates,
    })
    .from(socialites);
};

export const buildGuildWrappedKillQueries = (
  database: WrappedDatabase,
  options: {
    guildId: string;
    range: WrappedYearRange;
    visibility: KillStatsFilter;
  },
) => {
  const filter: KillStatsFilter = {
    AND: [{ guildId: options.guildId }, options.visibility],
  };

  const guildKills = and(
    buildKillStatsCondition(
      {
        guildId: guildBucket.guildId,
        npcId: guildBucket.npcId,
        world: guildBucket.world,
        npcType: guildBucket.npcType,
        npcLvl: guildBucket.npcLvl,
        npcName: guildBucket.npcName,
      },
      filter,
    ),
    bucketsInYear(guildBucket, options.range),
  );

  const date = sql<string>`to_char(${statsLocalTime(guildBucket.periodStart)}, ${LOCAL_DATE})`;
  const localHour = sql`extract(hour from ${statsLocalTime(memberBucket.periodStart)})`;

  return {
    types: database
      .select({
        type: guildBucket.npcType,
        kills: sumOfKills(guildBucket.kills),
      })
      .from(guildBucket)
      .where(guildKills)
      .groupBy(guildBucket.npcType),
    days: database
      .select({
        date: date.as("date"),
        kills: sumOfKills(guildBucket.kills),
        firstHour: min(guildBucket.periodStart),
      })
      .from(guildBucket)
      .where(guildKills)
      .groupBy(date),
    members: database
      .select({
        memberId: memberBucket.memberId,
        kills: sumOfKills(memberBucket.kills),
        nightKills:
          sql<number>`coalesce(sum(${memberBucket.kills}) filter (where ${localHour} >= ${WRAPPED_NIGHT.startsAt} or ${localHour} < ${WRAPPED_NIGHT.endsAt}), 0)`.mapWith(
            Number,
          ),
      })
      .from(memberBucket)
      .where(
        and(
          buildKillStatsCondition(
            {
              guildId: memberBucket.guildId,
              userId: memberBucket.discordUserId,
              memberId: memberBucket.memberId,
              npcId: memberBucket.npcId,
              world: memberBucket.world,
              npcType: memberBucket.npcType,
              npcLvl: memberBucket.npcLvl,
              npcName: memberBucket.npcName,
            },
            filter,
          ),
          bucketsInYear(memberBucket, options.range),
        ),
      )
      .groupBy(memberBucket.memberId),
  };
};
