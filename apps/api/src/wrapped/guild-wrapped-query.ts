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
  organizationLootRecordTable as record,
  playerSnapshotTable as player,
} from "#src/database/drizzle/loot.schema";
import {
  buildKillStatsCondition,
  type KillStatsFilter,
} from "#src/kills/kill-stats.repository";
import { statsLocalTime } from "#src/kills/kill-stats-period";
import { lootRarityCondition } from "#src/loots/loot-record-facts";
import type { LootSelection, WrappedDatabase } from "./user-wrapped-query.js";

type YearRange = { readonly start: string; readonly end: string };

const NIGHT_STARTS_AT = 22;

const NIGHT_ENDS_AT = 5;

const LOCAL_DATE = sql.raw(`'YYYY-MM-DD'`);

const recordInYear = (range: YearRange) =>
  and(
    isNull(record.archivedAt),
    gte(
      record.lootCreatedAt,
      sql`${range.start}::timestamptz at time zone 'UTC'`,
    ),
    lt(record.lootCreatedAt, sql`${range.end}::timestamptz at time zone 'UTC'`),
  );

export const organizationLoots =
  (options: {
    guildId: string;
    range: YearRange;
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
  range: YearRange,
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
      name: player.name,
    })
    .from(lootPlayer)
    .innerJoin(player, eq(player.id, lootPlayer.playerSnapshotId))
    .where(sql`${lootPlayer.lootId} = ANY(${sql.param(lootIds)}::int[])`);

export const buildWrappedSocialiteQuery = (
  database: WrappedDatabase,
  selected: LootSelection,
) => {
  const mate = alias(lootPlayer, "mate");
  const matePlayer = alias(player, "mate_player");
  const teammates = countDistinct(matePlayer.accountId);

  return database
    .select({
      name: sql<string>`mode() within group (order by ${player.name})`,
      teammates,
    })
    .from(lootPlayer)
    .innerJoin(player, eq(player.id, lootPlayer.playerSnapshotId))
    .innerJoin(mate, eq(mate.lootId, lootPlayer.lootId))
    .innerJoin(matePlayer, eq(matePlayer.id, mate.playerSnapshotId))
    .where(
      and(
        selected(lootPlayer.lootId),
        ne(matePlayer.accountId, player.accountId),
      ),
    )
    .groupBy(player.accountId)
    .orderBy(desc(teammates))
    .limit(1);
};

export const buildGuildWrappedKillQueries = (
  database: WrappedDatabase,
  options: { guildId: string; range: YearRange; visibility: KillStatsFilter },
) => {
  const filter: KillStatsFilter = {
    AND: [{ guildId: options.guildId }, options.visibility],
  };

  const inYear = (table: typeof guildBucket | typeof memberBucket) =>
    and(
      gte(table.periodStart, sql`${options.range.start}::timestamptz`),
      lt(table.periodStart, sql`${options.range.end}::timestamptz`),
    );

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
    inYear(guildBucket),
  );

  const sumOf = (table: typeof guildBucket | typeof memberBucket) =>
    sql<number>`sum(${table.kills})`.mapWith(Number);

  const date = sql<string>`to_char(${statsLocalTime(guildBucket.periodStart)}, ${LOCAL_DATE})`;
  const localHour = sql`extract(hour from ${statsLocalTime(memberBucket.periodStart)})`;

  return {
    types: database
      .select({ type: guildBucket.npcType, kills: sumOf(guildBucket) })
      .from(guildBucket)
      .where(guildKills)
      .groupBy(guildBucket.npcType),
    days: database
      .select({
        date: date.as("date"),
        kills: sumOf(guildBucket),
        firstHour: min(guildBucket.periodStart),
      })
      .from(guildBucket)
      .where(guildKills)
      .groupBy(date),
    members: database
      .select({
        memberId: memberBucket.memberId,
        kills: sumOf(memberBucket),
        nightKills:
          sql<number>`coalesce(sum(${memberBucket.kills}) filter (where ${localHour} >= ${NIGHT_STARTS_AT} or ${localHour} < ${NIGHT_ENDS_AT}), 0)`.mapWith(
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
          inYear(memberBucket),
        ),
      )
      .groupBy(memberBucket.memberId),
  };
};
