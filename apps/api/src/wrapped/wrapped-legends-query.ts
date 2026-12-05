import type { GameVersion } from "@lootlog/schema/game-version";
import type { WrappedYearRange } from "@lootlog/schema/wrapped";
import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  isNull,
  lt,
  ne,
  sql,
  type SQL,
} from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import {
  itemSnapshotTable as item,
  lootItemTable as lootItem,
  lootNpcTable as lootNpc,
  lootSubmissionTable as submission,
  lootTable as loot,
  npcSnapshotTable as npc,
  organizationLootRecordTable as record,
} from "#src/database/drizzle/loot.schema";
import { memberTable as member } from "#src/database/drizzle/organization.schema";
import { legend, strongestNpcRank } from "#src/loots/query/loot-stats-query";
import { inIntArray } from "#src/shared/sql-array";
import {
  onPlayedWorld,
  type LootSelection,
  type WrappedDatabase,
} from "./user-wrapped-query.js";

const lootInYear = (range: WrappedYearRange) =>
  and(
    gte(loot.createdAt, sql`${range.start}::timestamptz at time zone 'UTC'`),
    lt(loot.createdAt, sql`${range.end}::timestamptz at time zone 'UTC'`),
    onPlayedWorld(loot.world),
  );

export const lootsOfYear =
  (range: WrappedYearRange): LootSelection =>
  (lootId) =>
    sql`${lootId} in (${new QueryBuilder()
      .select({ id: loot.id })
      .from(loot)
      .where(lootInYear(range))})`;

export const buildLegendItemDropsQuery = (
  database: WrappedDatabase,
  range: WrappedYearRange,
) =>
  database
    .select({ itemId: item.itemId, drops: countDistinct(lootItem.lootId) })
    .from(lootItem)
    .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
    .where(and(lootsOfYear(range)(lootItem.lootId), legend))
    .groupBy(item.itemId);

export const buildLegendMapDropsQuery = (
  database: WrappedDatabase,
  range: WrappedYearRange,
) =>
  database
    .select({ name: loot.location, drops: countDistinct(loot.id) })
    .from(loot)
    .innerJoin(lootItem, eq(lootItem.lootId, loot.id))
    .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
    .where(and(lootInYear(range), legend))
    .groupBy(loot.location);

export const buildLegendNpcDropsQuery = (
  database: WrappedDatabase,
  range: WrappedYearRange,
) => {
  const legendLoots = database.$with("legend_loots").as(
    database
      .selectDistinct({ lootId: lootItem.lootId })
      .from(lootItem)
      .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
      .where(and(lootsOfYear(range)(lootItem.lootId), legend)),
  );

  const rankedNpcs = database.$with("ranked_npcs").as(
    database
      .select({
        name: sql<string>`${npc.name}`.as("npc_name"),
        rank: strongestNpcRank(lootNpc.lootId),
      })
      .from(lootNpc)
      .innerJoin(npc, eq(npc.id, lootNpc.npcSnapshotId))
      .where(
        sql`${lootNpc.lootId} in (select ${legendLoots.lootId} from ${legendLoots})`,
      ),
  );

  return database
    .with(legendLoots, rankedNpcs)
    .select({ name: rankedNpcs.name, drops: count() })
    .from(rankedNpcs)
    .where(eq(rankedNpcs.rank, 1))
    .groupBy(rankedNpcs.name);
};

export const buildLegendItemNamesQuery = (
  database: WrappedDatabase,
  options: { itemIds: readonly number[]; language: GameVersion },
) =>
  database
    .selectDistinctOn([item.itemId], {
      itemId: item.itemId,
      name: item.name,
      icon: item.icon,
    })
    .from(item)
    .where(
      and(
        inIntArray(item.itemId, options.itemIds),
        eq(item.gameVersion, options.language),
        legend,
      ),
    )
    .orderBy(item.itemId, desc(item.createdAt), desc(item.id));

type LegendsPerPlayerOptions = {
  selected: LootSelection;
  withoutUserId?: string;
};

const legendsPerPlayer = (
  database: WrappedDatabase,
  options: LegendsPerPlayerOptions,
) => {
  const legendLoots = database.$with("legend_loots").as(
    database
      .select({ lootId: lootItem.lootId, legends: count().as("legends") })
      .from(lootItem)
      .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
      .where(and(options.selected(lootItem.lootId), legend))
      .groupBy(lootItem.lootId),
  );

  const presence = database.$with("legend_presence").as(
    database
      .selectDistinct({
        lootId: legendLoots.lootId,
        player: member.userId,
        name: sql<string>`coalesce(${member.discordDisplayName}, ${member.name})`.as(
          "player_name",
        ),
        legends: legendLoots.legends,
      })
      .from(legendLoots)
      .innerJoin(record, eq(record.lootId, legendLoots.lootId))
      .innerJoin(submission, eq(submission.organizationLootRecordId, record.id))
      .innerJoin(member, eq(member.id, submission.memberId))
      .where(
        options.withoutUserId === undefined
          ? undefined
          : ne(member.userId, options.withoutUserId),
      ),
  );

  const perPlayer = database.$with("player_legends").as(
    database
      .select({
        player: presence.player,
        name: sql<string>`max(${presence.name})`.as("name"),
        legends: sql<number>`sum(${presence.legends})::int`.as("seen"),
      })
      .from(presence)
      .groupBy(presence.player),
  );

  return { perPlayer, ctes: [legendLoots, presence, perPlayer] as const };
};

export const buildLegendsPerPlayerQuery = (
  database: WrappedDatabase,
  options: LegendsPerPlayerOptions,
) => {
  const { perPlayer, ctes } = legendsPerPlayer(database, options);

  return database
    .with(...ctes)
    .select({ legends: perPlayer.legends, players: count() })
    .from(perPlayer)
    .groupBy(perPlayer.legends);
};

export const buildLegendLeadersQuery = (
  database: WrappedDatabase,
  options: LegendsPerPlayerOptions & { limit: number },
) => {
  const { perPlayer, ctes } = legendsPerPlayer(database, options);

  return database
    .with(...ctes)
    .select({ name: perPlayer.name, legends: perPlayer.legends })
    .from(perPlayer)
    .orderBy(desc(perPlayer.legends), asc(perPlayer.player))
    .limit(options.limit);
};

export const buildUserLootOrganizationQuery = (
  database: WrappedDatabase,
  options: { lootIds: readonly number[]; visibleRecord: SQL },
) =>
  database
    .select({ guildId: record.guildId })
    .from(record)
    .where(
      and(
        inIntArray(record.lootId, options.lootIds),
        isNull(record.archivedAt),
        options.visibleRecord,
      ),
    )
    .groupBy(record.guildId)
    .orderBy(desc(count()), asc(record.guildId))
    .limit(1);

export const buildSelectedLootIdsQuery = (
  database: WrappedDatabase,
  options: { lootIds: readonly number[]; selected: LootSelection },
) =>
  database
    .select({ id: loot.id })
    .from(loot)
    .where(
      and(inIntArray(loot.id, options.lootIds), options.selected(loot.id)),
    );
