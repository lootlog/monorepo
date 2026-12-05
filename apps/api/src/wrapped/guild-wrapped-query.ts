import { WRAPPED_NIGHT } from "@lootlog/domain/wrapped";
import {
  WRAPPED_TEST_WORLD,
  type WrappedYearRange,
} from "@lootlog/schema/wrapped";
import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  isNull,
  lt,
  min,
  ne,
  notInArray,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import {
  guildKillBucketTable as guildBucket,
  memberKillBucketTable as memberBucket,
} from "#src/database/drizzle/kill-statistics.schema";
import {
  lootPlayerTable as lootPlayer,
  lootTable as loot,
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
  sumOfKills,
  type LootSelection,
  type WrappedDatabase,
} from "./user-wrapped-query.js";

const LOCAL_DATE = sql.raw(`'YYYY-MM-DD'`);

const recordInYear = (range: WrappedYearRange) =>
  and(
    isNull(record.archivedAt),
    gte(
      record.lootCreatedAt,
      sql`${range.start}::timestamptz at time zone 'UTC'`,
    ),
    lt(record.lootCreatedAt, sql`${range.end}::timestamptz at time zone 'UTC'`),
    notInArray(
      record.lootId,
      new QueryBuilder()
        .select({ id: loot.id })
        .from(loot)
        .where(
          and(
            eq(loot.world, WRAPPED_TEST_WORLD),
            gte(
              loot.createdAt,
              sql`${range.start}::timestamptz at time zone 'UTC'`,
            ),
            lt(
              loot.createdAt,
              sql`${range.end}::timestamptz at time zone 'UTC'`,
            ),
          ),
        ),
    ),
  );

export const organizationLoots =
  (options: {
    guildId: string;
    range: WrappedYearRange;
    visibility: SQL | undefined;
    rareOnly?: boolean;
  }): LootSelection =>
  (lootId) =>
    sql`${lootId} = any(array(${new QueryBuilder()
      .select({ lootId: record.lootId })
      .from(record)
      .where(
        and(
          eq(record.guildId, options.guildId),
          recordInYear(options.range),
          options.visibility,
          options.rareOnly
            ? lootRarityCondition(record.lootRarityMask, [
                "HEROIC",
                "LEGENDARY",
              ])
            : undefined,
        ),
      )}))`;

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
  const mate = alias(lootPlayer, "mate");
  const matePlayer = alias(player, "mate_player");

  const socialites = database.$with("socialites").as(
    database
      .select({
        world: player.world,
        characterId: player.characterId,
        accountId: sql<number>`max(${player.accountId})`.as("account_id"),
        teammates: countDistinct(matePlayer.characterId).as("teammates"),
      })
      .from(lootPlayer)
      .innerJoin(player, eq(player.id, lootPlayer.playerSnapshotId))
      .innerJoin(mate, eq(mate.lootId, lootPlayer.lootId))
      .innerJoin(matePlayer, eq(matePlayer.id, mate.playerSnapshotId))
      .where(
        and(
          selected(lootPlayer.lootId),
          ne(matePlayer.characterId, player.characterId),
        ),
      )
      .groupBy(player.world, player.characterId)
      .orderBy(desc(countDistinct(matePlayer.characterId)))
      .limit(1),
  );

  return database
    .with(socialites)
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
