import type { GameVersion } from "@lootlog/schema/game-version";
import type { WrappedYearRange } from "@lootlog/schema/wrapped";
import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  isNull,
  ne,
  sql,
  type SQL,
} from "drizzle-orm";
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
  lootInYear,
  type LootSelection,
  type WrappedDatabase,
} from "./user-wrapped-query.js";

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

const selectedLegendLoots = (
  database: WrappedDatabase,
  options: LegendsPerPlayerOptions,
) => {
  return database.$with("legend_loots").as(
    database
      .select({ lootId: lootItem.lootId, legends: count().as("legends") })
      .from(lootItem)
      .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
      .where(and(options.selected(lootItem.lootId), legend))
      .groupBy(lootItem.lootId),
  );
};

const legendsPerPlayer = (
  database: WrappedDatabase,
  legendLoots: ReturnType<typeof selectedLegendLoots>,
  withoutUserId?: string,
) => {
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
        withoutUserId === undefined
          ? undefined
          : ne(member.userId, withoutUserId),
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

export const buildLegendTotalsQuery = (
  database: WrappedDatabase,
  range: WrappedYearRange,
  includePlayers: boolean,
) => {
  const drops = database.$with("legend_drops").as(
    database
      .select({
        lootId: lootItem.lootId,
        itemId: item.itemId,
        location: loot.location,
      })
      .from(lootItem)
      .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
      .innerJoin(loot, eq(loot.id, lootItem.lootId))
      .where(and(legend, lootInYear(range))),
  );

  const legendLoots = database.$with("legend_loots").as(
    database
      .select({ lootId: drops.lootId, legends: count().as("legends") })
      .from(drops)
      .groupBy(drops.lootId),
  );

  const { perPlayer, ctes } = legendsPerPlayer(database, legendLoots);

  const ranked = database.$with("ranked_npcs").as(
    database
      .select({ name: npc.name, rank: strongestNpcRank(lootNpc.lootId) })
      .from(lootNpc)
      .innerJoin(legendLoots, eq(legendLoots.lootId, lootNpc.lootId))
      .innerJoin(npc, eq(npc.id, lootNpc.npcSnapshotId)),
  );

  const items = database.$with("items").as(
    database
      .select({
        itemId: drops.itemId,
        drops: countDistinct(drops.lootId).as("drops"),
      })
      .from(drops)
      .groupBy(drops.itemId),
  );

  const maps = database.$with("maps").as(
    database
      .select({
        name: sql<string>`${drops.location}`.as("name"),
        drops: countDistinct(drops.lootId).as("drops"),
      })
      .from(drops)
      .groupBy(drops.location),
  );

  const npcs = database.$with("npcs").as(
    database
      .select({ name: ranked.name, drops: count().as("drops") })
      .from(ranked)
      .where(eq(ranked.rank, 1))
      .groupBy(ranked.name),
  );

  const players = database.$with("player_distribution").as(
    database
      .select({
        legends: sql<number>`${perPlayer.legends}`.as("legends"),
        players: count().as("players"),
      })
      .from(perPlayer)
      .groupBy(perPlayer.legends),
  );

  const collect = (rows: typeof players | typeof maps | typeof npcs) =>
    database
      .select({ data: sql`coalesce(json_agg(${rows}), '[]'::json)` })
      .from(rows);

  return database
    .with(
      drops,
      ...(includePlayers ? [...ctes, players] : [legendLoots]),
      ranked,
      items,
      maps,
      npcs,
    )
    .select({
      items: sql`coalesce(json_agg(${items}), '[]'::json)`,
      maps: sql`(${collect(maps)})`,
      npcs: sql`(${collect(npcs)})`,
      players: includePlayers ? sql`(${collect(players)})` : sql`'[]'::json`,
    })
    .from(items);
};

export const buildOrganizationLegendRankingQuery = (
  database: WrappedDatabase,
  options: LegendsPerPlayerOptions & { legends: number; limit: number },
) => {
  const { perPlayer, ctes } = legendsPerPlayer(
    database,
    selectedLegendLoots(database, options),
    options.withoutUserId,
  );

  return database
    .with(...ctes)
    .select({
      name: perPlayer.name,
      legends: perPlayer.legends,
      members: sql<number>`count(*) over ()`.mapWith(Number),
      ahead:
        sql<number>`count(*) filter (where ${perPlayer.legends} > ${options.legends}) over ()`.mapWith(
          Number,
        ),
    })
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
