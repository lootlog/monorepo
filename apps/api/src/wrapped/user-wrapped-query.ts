import type { GameVersion } from "@lootlog/schema/game-version";
import type { NpcTypeEnum } from "@lootlog/schema/npc-type";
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
  lt,
  ne,
  notInArray,
  sql,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import { alias, QueryBuilder, type AnyPgColumn } from "drizzle-orm/pg-core";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  userCharacterKillBucketTable as characterBucket,
  userKillBucketTable as bucket,
  userKillCharacterTable as killCharacter,
} from "#src/database/drizzle/kill-statistics.schema";
import {
  itemSnapshotTable as item,
  lootItemTable as lootItem,
  lootNpcTable as lootNpc,
  lootPlayerTable as lootPlayer,
  lootTable as loot,
  npcSnapshotTable as npc,
  playerSnapshotTable as player,
} from "#src/database/drizzle/loot.schema";
import { statsLocalTimeOfUtc } from "#src/kills/kill-stats-period";
import { legend, strongestNpcRank } from "#src/loots/query/loot-stats-query";
import { inIntArray } from "#src/shared/sql-array";

export type WrappedDatabase = Pick<
  typeof ApiDatabase.Service,
  "select" | "selectDistinct" | "selectDistinctOn" | "$with" | "with"
>;

const ISO_UTC = sql.raw(`'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`);

const LOCAL_HOUR = sql.raw(`'YYYY-MM-DD"T"HH24'`);

export type LootSelection = (lootId: SQLWrapper) => SQL;

export const onPlayedWorld = (world: SQLWrapper) =>
  ne(world, WRAPPED_TEST_WORLD);

export const bucketsInYear = (
  table: { periodStart: SQLWrapper; world: SQLWrapper },
  range: WrappedYearRange,
) =>
  and(
    gte(table.periodStart, sql`${range.start}::timestamptz`),
    lt(table.periodStart, sql`${range.end}::timestamptz`),
    onPlayedWorld(table.world),
  );

export const sumOfKills = (kills: SQLWrapper) =>
  sql<number>`sum(${kills})`.mapWith(Number);

export const buildWrappedLootHoursQuery = (
  database: WrappedDatabase,
  selected: LootSelection,
) => {
  const hour = sql<string>`to_char(date_trunc('hour', ${statsLocalTimeOfUtc(loot.createdAt)}), ${LOCAL_HOUR})`;

  const rarity = (value: "UNIQUE" | "HEROIC") =>
    sql<number>`count(*) filter (where ${eq(item.rarity, value)})`.mapWith(
      Number,
    );

  return database
    .select({
      hour: hour.as("hour"),
      loots: countDistinct(lootItem.lootId),
      unique: rarity("UNIQUE"),
      heroic: rarity("HEROIC"),
      legends: sql<number>`count(*) filter (where ${legend})`.mapWith(Number),
    })
    .from(lootItem)
    .innerJoin(loot, eq(loot.id, lootItem.lootId))
    .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
    .where(selected(lootItem.lootId))
    .groupBy(hour);
};

export const buildWrappedLegendsQuery = (
  database: WrappedDatabase,
  selected: LootSelection,
) => {
  const legendItems = database.$with("legend_items").as(
    database
      .select({
        lootId: lootItem.lootId,
        hid: lootItem.hid,
        itemId: sql<number>`${item.itemId}`.as("item_id"),
        itemLanguage: sql<GameVersion>`${item.gameVersion}`.as("item_language"),
        itemName: sql<string>`${item.name}`.as("item_name"),
        itemIcon: sql<string>`${item.icon}`.as("item_icon"),
      })
      .from(lootItem)
      .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
      .where(and(selected(lootItem.lootId), legend)),
  );

  const rankedNpcs = database.$with("ranked_npcs").as(
    database
      .select({
        lootId: lootNpc.lootId,
        name: sql<string>`${npc.name}`.as("npc_name"),
        icon: sql<string | null>`${npc.icon}`.as("npc_icon"),
        type: sql<NpcTypeEnum | null>`${npc.type}`.as("npc_type"),
        rank: strongestNpcRank(lootNpc.lootId),
      })
      .from(lootNpc)
      .innerJoin(npc, eq(npc.id, lootNpc.npcSnapshotId))
      .where(
        sql`${lootNpc.lootId} in (select ${legendItems.lootId} from ${legendItems})`,
      ),
  );

  const ownerKey = sql`(select share.key from jsonb_each(${loot.lootShare}) as share(key, value) where jsonb_typeof(share.value) = 'array' and jsonb_exists(share.value, ${legendItems.hid}) limit 1)`;

  const ownerField = <T>(column: AnyPgColumn | SQL) =>
    sql<T | null>`(${new QueryBuilder()
      .select({ value: column })
      .from(lootPlayer)
      .innerJoin(player, eq(player.id, lootPlayer.playerSnapshotId))
      .where(
        and(
          eq(lootPlayer.lootId, loot.id),
          sql`${player.characterId}::text || ${player.accountId}::text = ${ownerKey}`,
        ),
      )
      .limit(1)})`;

  return database
    .with(legendItems, rankedNpcs)
    .select({
      lootId: legendItems.lootId,
      droppedAt: sql<string>`to_char(${loot.createdAt}, ${ISO_UTC})`,
      world: loot.world,
      location: loot.location,
      itemId: legendItems.itemId,
      itemLanguage: legendItems.itemLanguage,
      itemName: legendItems.itemName,
      itemIcon: legendItems.itemIcon,
      npcName: rankedNpcs.name,
      npcIcon: rankedNpcs.icon,
      npcType: rankedNpcs.type,
      ownerAccountId: ownerField<number>(player.accountId),
      ownerCharacterId: ownerField<number>(player.characterId),
      ownerName: ownerField<string>(latestCharacterName(player)),
      solo: sql<boolean>`(${new QueryBuilder()
        .select({ players: count() })
        .from(lootPlayer)
        .where(eq(lootPlayer.lootId, loot.id))}) = 1`,
    })
    .from(legendItems)
    .innerJoin(loot, eq(loot.id, legendItems.lootId))
    .leftJoin(
      rankedNpcs,
      and(eq(rankedNpcs.lootId, legendItems.lootId), eq(rankedNpcs.rank, 1)),
    );
};

const newestSnapshot = alias(player, "newest_snapshot");

export const latestCharacterName = (character: {
  world: SQLWrapper;
  accountId: SQLWrapper;
  characterId: SQLWrapper;
}) =>
  sql<string>`(${new QueryBuilder()
    .select({ name: newestSnapshot.name })
    .from(newestSnapshot)
    .where(
      and(
        eq(newestSnapshot.world, character.world),
        eq(newestSnapshot.accountId, character.accountId),
        eq(newestSnapshot.characterId, character.characterId),
      ),
    )
    .orderBy(desc(newestSnapshot.id))
    .limit(1)})`;

export const buildUserWrappedTeammatesQuery = (
  database: WrappedDatabase,
  options: {
    lootIds: readonly number[];
    ownAccountIds: readonly number[];
  },
) => {
  const ownSlot = alias(lootPlayer, "own_slot");
  const ownPlayer = alias(player, "own_player");

  const latest = <T>(column: SQLWrapper) =>
    sql<T>`(array_agg(${column} order by ${lootPlayer.lootId} desc) filter (where ${column} is not null))[1]`;

  const legendLoots = database.$with("legend_loots").as(
    database
      .selectDistinct({ lootId: lootItem.lootId })
      .from(lootItem)
      .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
      .where(and(inIntArray(lootItem.lootId, options.lootIds), legend)),
  );

  const pairs = database.$with("pairs").as(
    database
      .select({
        world: player.world,
        characterId: player.characterId,
        ownCharacterId: sql<number>`${ownPlayer.characterId}`.as(
          "own_character_id",
        ),
        accountId: sql<number>`max(${player.accountId})`.as("account_id"),
        profession: latest<string | null>(player.prof).as("profession"),
        icon: latest<string | null>(player.icon).as("icon"),
        loots: countDistinct(lootPlayer.lootId).as("loots"),
        legends: countDistinct(legendLoots.lootId).as("legends"),
      })
      .from(lootPlayer)
      .innerJoin(player, eq(player.id, lootPlayer.playerSnapshotId))
      .innerJoin(ownSlot, eq(ownSlot.lootId, lootPlayer.lootId))
      .innerJoin(ownPlayer, eq(ownPlayer.id, ownSlot.playerSnapshotId))
      .leftJoin(legendLoots, eq(legendLoots.lootId, lootPlayer.lootId))
      .where(
        and(
          inIntArray(lootPlayer.lootId, options.lootIds),
          notInArray(player.accountId, [...options.ownAccountIds]),
          inIntArray(ownPlayer.accountId, options.ownAccountIds),
        ),
      )
      .groupBy(player.world, player.characterId, ownPlayer.characterId),
  );

  const teammates = database
    .$with("teammates")
    .as(
      database
        .selectDistinctOn([pairs.world, pairs.characterId])
        .from(pairs)
        .orderBy(
          pairs.world,
          pairs.characterId,
          desc(pairs.loots),
          desc(pairs.legends),
        ),
    );

  return database
    .with(legendLoots, pairs, teammates)
    .select({
      name: latestCharacterName(teammates),
      profession: teammates.profession,
      icon: teammates.icon,
      loots: teammates.loots,
      legends: teammates.legends,
    })
    .from(teammates);
};

export const buildWrappedLootWorldsQuery = (
  database: WrappedDatabase,
  selected: LootSelection,
) =>
  database
    .select({
      world: loot.world,
      loots: countDistinct(lootItem.lootId),
      legends: sql<number>`count(*) filter (where ${legend})`.mapWith(Number),
    })
    .from(lootItem)
    .innerJoin(loot, eq(loot.id, lootItem.lootId))
    .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
    .where(selected(lootItem.lootId))
    .groupBy(loot.world);

export const buildUserWrappedOwnCharactersQuery = (
  database: WrappedDatabase,
  options: {
    lootIds: readonly number[];
    ownAccountIds: readonly number[];
  },
) =>
  database
    .select({
      characterId: player.characterId,
      name: sql<string>`(array_agg(${player.name} order by ${lootPlayer.lootId} desc))[1]`,
      icon: sql<
        string | null
      >`(array_agg(${player.icon} order by ${lootPlayer.lootId} desc) filter (where ${player.icon} is not null))[1]`,
      world: player.world,
      loots: countDistinct(lootPlayer.lootId),
    })
    .from(lootPlayer)
    .innerJoin(player, eq(player.id, lootPlayer.playerSnapshotId))
    .where(
      and(
        inIntArray(lootPlayer.lootId, options.lootIds),
        inIntArray(player.accountId, options.ownAccountIds),
      ),
    )
    .groupBy(player.world, player.characterId)
    .orderBy(desc(countDistinct(lootPlayer.lootId)));

export const buildUserWrappedKillQueries = (
  database: WrappedDatabase,
  options: { discordId: string; range: WrappedYearRange },
) => {
  const inYear = (table: typeof bucket | typeof characterBucket) =>
    and(
      eq(table.discordUserId, options.discordId),
      bucketsInYear(table, options.range),
    );

  const latest = <T>(column: SQLWrapper) =>
    sql<T>`(array_agg(${column} order by ${bucket.periodStart} desc))[1]`;

  return {
    npcs: database
      .select({
        world: bucket.world,
        name: bucket.npcName,
        type: latest<(typeof bucket.$inferSelect)["npcType"]>(bucket.npcType),
        icon: latest<string | null>(bucket.npcIcon),
        kills: sumOfKills(bucket.kills),
      })
      .from(bucket)
      .where(inYear(bucket))
      .groupBy(bucket.world, bucket.npcName),
    hours: database
      .select({ start: bucket.periodStart, kills: sumOfKills(bucket.kills) })
      .from(bucket)
      .where(inYear(bucket))
      .groupBy(bucket.periodStart),
    characters: database
      .select({
        world: characterBucket.world,
        characterId: characterBucket.characterId,
        name: killCharacter.name,
        icon: killCharacter.icon,
        kills: sumOfKills(characterBucket.kills),
      })
      .from(characterBucket)
      .leftJoin(
        killCharacter,
        and(
          eq(killCharacter.discordUserId, characterBucket.discordUserId),
          eq(killCharacter.world, characterBucket.world),
          eq(killCharacter.characterId, characterBucket.characterId),
        ),
      )
      .where(inYear(characterBucket))
      .groupBy(
        characterBucket.world,
        characterBucket.characterId,
        killCharacter.name,
        killCharacter.icon,
      ),
  };
};
