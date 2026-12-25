import { makeLootQueryPersistence } from "#src/loots/query/loot-query.repository";
import { strongestNpcFirst } from "#src/loots/strongest-npc-order";
import { UserFeedItem } from "@lootlog/protocol/feed";
import { joinItemStat } from "@lootlog/domain/item-stat";
import {
  ACTIVITY_FEED_LOOT_AFTER_KILL_MS,
  ACTIVITY_FEED_LOOT_BEFORE_KILL_MS,
  activityFeedNpcTypes,
  type ActivityFeedNpcCategory,
} from "@lootlog/domain/activity-feed";
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { Clock, Effect, Schema, Struct } from "effect";
import {
  planPerExecution,
  type ApiDatabase,
} from "#src/database/drizzle/database";
import { guildKillActivityTable } from "#src/database/drizzle/kill-statistics.schema";
import {
  lootTable,
  organizationLootRecordTable,
  lootNpcTable,
  npcSnapshotTable,
  lootItemTable,
  itemSnapshotTable,
} from "#src/database/drizzle/loot.schema";
import { guildTable } from "#src/database/drizzle/organization.schema";
import {
  buildUserLootRecordCondition,
  loadUserLootScopes,
  userLootScopeAccess,
  type UserLootScope,
} from "#src/loots/query/user-loot-scopes";
import { readableRoles, visibilityFilter } from "#src/kills/kill-query-support";
import { buildKillStatsCondition } from "#src/kills/kill-stats.repository";
import type {
  UserFeedResponse,
  UserFeedQuery,
} from "#src/contracts/users/feed-schemas";

const predicates = (
  scopes: ReadonlyArray<UserLootScope>,
  discordId: string,
) => {
  const kills = scopes.flatMap((scope) => {
    const access = userLootScopeAccess(scope, discordId);

    return access
      ? [
          and(
            eq(guildKillActivityTable.guildId, scope.guild.id),
            buildKillStatsCondition(
              guildKillActivityTable,
              visibilityFilter(access.policy, readableRoles(scope.roles)),
            ),
          ),
        ]
      : [];
  });

  return {
    kills: or(...kills) ?? sql`false`,
    loots: buildUserLootRecordCondition(scopes, discordId),
  };
};

export type FeedFilters = {
  readonly excludedNpcCategories?: ReadonlyArray<ActivityFeedNpcCategory>;
  readonly withLootOnly?: boolean;
};

export const buildUserFeedQuery = (
  scopes: ReadonlyArray<UserLootScope>,
  discordId: string,
  cutoff: string,
  selection?: {
    kill?: { world: string; npcId: number; minute: Date };
    lootId?: number;
  },
  filters: FeedFilters = {},
) => {
  const query = new QueryBuilder();
  const visible = predicates(scopes, discordId);
  const activity = guildKillActivityTable;
  const record = organizationLootRecordTable;
  const minute = sql`date_trunc('minute', ${activity.occurredAt})`;
  const killMinuteKey = sql`${activity.world} || ':' || ${activity.npcId} || ':' || to_char(${minute}, 'YYYYMMDDHH24MI')`;
  const cutoffTimestamp = sql`${cutoff}::timestamptz at time zone 'UTC'`;
  let killSelection: SQL | undefined;
  let lootSelection: SQL | undefined;

  const excludedNpcTypes = activityFeedNpcTypes(
    filters.excludedNpcCategories ?? [],
  );

  if (selection?.kill) {
    killSelection = and(
      eq(activity.world, selection.kill.world),
      eq(activity.npcId, selection.kill.npcId),
      gte(
        activity.occurredAt,
        sql`${selection.kill.minute.toISOString()}::timestamptz at time zone 'UTC'`,
      ),
      lt(
        activity.occurredAt,
        sql`${new Date(selection.kill.minute.getTime() + 60000).toISOString()}::timestamptz at time zone 'UTC'`,
      ),
    );
    lootSelection = sql`false`;
  }

  if (selection?.lootId !== undefined) {
    killSelection = sql`false`;

    if (!selection.kill) lootSelection = eq(lootTable.id, selection.lootId);
  }

  const kills = query.$with("kill_groups").as(
    query
      .select({
        guildId: activity.guildId,
        world: activity.world,
        npcId: activity.npcId,
        minute: minute.as("minute"),
        entryId:
          sql`'kill:' || ${activity.guildId} || ':' || ${killMinuteKey}`.as(
            "entry_id",
          ),
        occurredAt: sql`max(${activity.occurredAt})`.as("occurred_at"),
        count: sql`count(*)::int`.as("count"),
        groupKey: sql`'kill:' || ${killMinuteKey}`.as("group_key"),
        name: sql`(array_agg(${activity.npcName} order by ${activity.occurredAt} desc, ${activity.id} desc))[1]`.as(
          "name",
        ),
        type: sql`(array_agg(${activity.npcType} order by ${activity.occurredAt} desc, ${activity.id} desc))[1]::text`.as(
          "type",
        ),
        lvl: sql`(array_agg(${activity.npcLvl} order by ${activity.occurredAt} desc, ${activity.id} desc))[1]`.as(
          "lvl",
        ),
        icon: sql`(array_agg(${activity.npcIcon} order by ${activity.occurredAt} desc, ${activity.id} desc))[1]`.as(
          "icon",
        ),
        prof: sql`(array_agg(${activity.npcProf} order by ${activity.occurredAt} desc, ${activity.id} desc))[1]`.as(
          "prof",
        ),
      })
      .from(activity)
      .where(
        and(
          gte(activity.occurredAt, cutoffTimestamp),
          visible.kills,
          killSelection,
          excludedNpcTypes.length
            ? notInArray(activity.npcType, excludedNpcTypes)
            : undefined,
        ),
      )
      .groupBy(activity.guildId, activity.world, activity.npcId, minute)
      .orderBy(({ occurredAt, entryId }) => [desc(occurredAt), desc(entryId)]),
  );

  const loots = query.$with("visible_loots").as(
    query
      .select({
        recordId: record.id,
        entryId: sql`'loot:' || ${record.id}`.as("entry_id"),
        guildId: record.guildId,
        lootId: sql`${lootTable.id}`.as("loot_id"),
        world: lootTable.world,
        occurredAt: sql`${record.createdAt}`.as("occurred_at"),
      })
      .from(record)
      .innerJoin(lootTable, eq(lootTable.id, record.lootId))
      .where(
        and(
          isNull(record.archivedAt),
          gte(record.createdAt, cutoffTimestamp),
          visible.loots,
          lootSelection,
        ),
      )
      .orderBy(({ occurredAt, entryId }) => [desc(occurredAt), desc(entryId)]),
  );

  const feedNpcId = sql<number>`coalesce(${lootNpcTable.runtimeNpcId}, ${npcSnapshotTable.npcId})`;

  const lootNpcs = query.$with("loot_top_npcs").as(
    query
      .selectDistinctOn([lootNpcTable.lootId], {
        lootId: lootNpcTable.lootId,
        npcId: feedNpcId.as("top_npc_id"),
        npcType: sql`coalesce(${npcSnapshotTable.type}::text, 'COMMON')`.as(
          "top_npc_type",
        ),
        npcName: sql`${npcSnapshotTable.name}`.as("top_npc_name"),
      })
      .from(lootNpcTable)
      .innerJoin(
        npcSnapshotTable,
        eq(npcSnapshotTable.id, lootNpcTable.npcSnapshotId),
      )
      .where(
        inArray(
          lootNpcTable.lootId,
          query.select({ lootId: loots.lootId }).from(loots),
        ),
      )
      .orderBy(lootNpcTable.lootId, ...strongestNpcFirst),
  );

  const killMinuteOffset = sql.identifier("kill_minute_offset");

  const linkedLoots = query.$with("linked_loots").as(
    query
      .selectDistinctOn([loots.recordId], {
        recordId: sql`${loots.recordId}`.as("linked_record_id"),
        groupKey:
          sql`coalesce(${kills.groupKey}, 'loot:' || ${loots.lootId})`.as(
            "linked_group_key",
          ),
      })
      .from(loots)
      .leftJoin(lootNpcs, eq(lootNpcs.lootId, loots.lootId))
      .crossJoin(sql`unnest(array[0, 1, 2, 3]) as ${killMinuteOffset}`)
      .leftJoin(
        kills,
        and(
          eq(kills.guildId, loots.guildId),
          eq(kills.world, loots.world),
          or(
            and(
              eq(lootNpcs.npcType, NpcTypeEnum.COLOSSUS),
              eq(kills.type, NpcTypeEnum.COLOSSUS),
              eq(kills.name, lootNpcs.npcName),
            ),
            and(
              ne(lootNpcs.npcType, NpcTypeEnum.COLOSSUS),
              eq(kills.npcId, lootNpcs.npcId),
            ),
          ),
          eq(
            kills.minute,
            sql`date_trunc('minute', ${loots.occurredAt} - ${ACTIVITY_FEED_LOOT_AFTER_KILL_MS} * interval '1 millisecond') + ${killMinuteOffset} * interval '1 minute'`,
          ),
          gte(
            kills.occurredAt,
            sql`${loots.occurredAt} - ${ACTIVITY_FEED_LOOT_AFTER_KILL_MS} * interval '1 millisecond'`,
          ),
          lte(
            kills.occurredAt,
            sql`${loots.occurredAt} + ${ACTIVITY_FEED_LOOT_BEFORE_KILL_MS} * interval '1 millisecond'`,
          ),
        ),
      )
      .where(
        excludedNpcTypes.length
          ? notInArray(
              sql`coalesce(${lootNpcs.npcType}, 'COMMON')`,
              excludedNpcTypes,
            )
          : undefined,
      )
      .orderBy(
        loots.recordId,
        sql`abs(extract(epoch from ${kills.occurredAt} - ${loots.occurredAt})) nulls last`,
      ),
  );

  const candidates = query.$with("group_candidates").as(
    query
      .select({
        groupKey: kills.groupKey,
        occurredAt: kills.occurredAt,
        hasLoot: sql`false`.as("has_loot"),
      })
      .from(kills)
      .unionAll(
        query
          .select({
            groupKey: linkedLoots.groupKey,
            occurredAt: loots.occurredAt,
            hasLoot: sql`true`.as("has_loot"),
          })
          .from(linkedLoots)
          .innerJoin(loots, eq(loots.recordId, linkedLoots.recordId)),
      ),
  );

  const selected = query.$with("selected_groups").as(
    query
      .select({
        groupKey: candidates.groupKey,
        occurredAt: sql`max(${candidates.occurredAt})`.as("occurred_at"),
      })
      .from(candidates)
      .groupBy(candidates.groupKey)
      .having(
        filters.withLootOnly ? sql`bool_or(${candidates.hasLoot})` : undefined,
      )
      .orderBy(({ occurredAt, groupKey }) => [desc(occurredAt), desc(groupKey)])
      .limit(20),
  );

  const npc = query
    .select({
      value: sql`json_build_object('id', ${feedNpcId}, 'name', ${npcSnapshotTable.name}, 'type', ${npcSnapshotTable.type}, 'lvl', ${npcSnapshotTable.lvl}, 'icon', ${npcSnapshotTable.icon}, 'prof', ${npcSnapshotTable.prof})`,
    })
    .from(lootNpcTable)
    .innerJoin(
      npcSnapshotTable,
      eq(npcSnapshotTable.id, lootNpcTable.npcSnapshotId),
    )
    .where(eq(lootNpcTable.lootId, loots.lootId))
    .orderBy(...strongestNpcFirst)
    .limit(1);

  const previewItems = query
    .select({
      id: sql`${itemSnapshotTable.itemId}`.as("id"),
      name: itemSnapshotTable.name,
      icon: itemSnapshotTable.icon,
      rarity: itemSnapshotTable.rarity,
      statRaw: itemSnapshotTable.statRaw,
      instanceStat: lootItemTable.instanceStat,
      type: sql`${itemSnapshotTable.itemType}`.as("type"),
      lvl: itemSnapshotTable.lvl,
    })
    .from(lootItemTable)
    .innerJoin(
      itemSnapshotTable,
      eq(itemSnapshotTable.id, lootItemTable.itemSnapshotId),
    )
    .where(eq(lootItemTable.lootId, loots.lootId))
    .orderBy(lootItemTable.id)
    .limit(3)
    .as("i");

  const items = query
    .select({ value: sql`json_agg(${sql.identifier("i")})` })
    .from(previewItems);

  const itemCount = query
    .select({ count: sql`count(*)` })
    .from(lootItemTable)
    .where(eq(lootItemTable.lootId, loots.lootId));

  const guild = sql`json_build_object('id', ${guildTable.id}, 'name', ${guildTable.name}, 'vanityUrl', ${guildTable.vanityUrl})`;

  const entries = query.$with("entries").as(
    query
      .select({
        occurredAt: kills.occurredAt,
        item: sql`json_build_object('id', ${kills.entryId}, 'groupKey', ${kills.groupKey}, 'version', ${kills.count}, 'type', 'kill',
        'occurredAt', to_char(${kills.occurredAt}, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'world', ${kills.world},
        'guild', ${guild}, 'npc', json_build_object('id', ${kills.npcId}, 'name', ${kills.name}, 'type', ${kills.type}, 'lvl', ${kills.lvl}, 'icon', ${kills.icon}, 'prof', ${kills.prof}), 'count', ${kills.count})`.as(
          "item",
        ),
      })
      .from(kills)
      .innerJoin(selected, eq(selected.groupKey, kills.groupKey))
      .innerJoin(guildTable, eq(guildTable.id, kills.guildId))
      .unionAll(
        query
          .select({
            occurredAt: loots.occurredAt,
            item: sql`json_build_object('id', ${loots.entryId}, 'groupKey', 'loot:' || ${loots.lootId}, 'version', 1, 'type', 'loot', 'lootId', ${loots.lootId},
          'occurredAt', to_char(${loots.occurredAt}, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'world', ${loots.world},
          'guild', ${guild}, 'npc', (${npc}), 'items', coalesce((${items}), '[]'::json),
          'additionalItemsCount', greatest(0, (${itemCount}) - 3))`.as("item"),
          })
          .from(linkedLoots)
          .innerJoin(selected, eq(selected.groupKey, linkedLoots.groupKey))
          .innerJoin(loots, eq(loots.recordId, linkedLoots.recordId))
          .innerJoin(guildTable, eq(guildTable.id, loots.guildId)),
      ),
  );

  return query
    .with(kills, loots, lootNpcs, linkedLoots, candidates, selected, entries)
    .select({ item: entries.item })
    .from(entries)
    .orderBy(desc(entries.occurredAt), desc(sql`${entries.item}->>'id'`));
};

const [KillFeedItem, LootFeedItem] = UserFeedItem.members;

const LootFeedRowItem = LootFeedItem.mapFields(
  Struct.assign({
    items: Schema.Array(
      LootFeedItem.fields.items.value.mapFields((fields) => ({
        ...Struct.omit(fields, ["stat"]),
        statRaw: Schema.String,
        instanceStat: Schema.NullOr(Schema.String),
      })),
    ),
  }),
);

const UserFeedRowItem = Schema.Union([KillFeedItem, LootFeedRowItem]);

const decodeUserFeedRows = Schema.decodeUnknownEffect(
  Schema.Array(Schema.Struct({ item: UserFeedRowItem })),
);

const toUserFeedItem = (item: typeof UserFeedRowItem.Type): UserFeedItem =>
  item.type === "kill"
    ? item
    : {
        ...item,
        items: item.items.map(({ statRaw, instanceStat, ...preview }) => ({
          ...preview,
          stat: joinItemStat(statRaw, instanceStat),
        })),
      };

const readFeedItems = Effect.fnUntraced(function* (
  database: Pick<typeof ApiDatabase.Service, "execute">,
  query: ReturnType<typeof buildUserFeedQuery>,
) {
  const rows = yield* database
    .execute(query, "objects")
    .pipe(planPerExecution, Effect.flatMap(decodeUserFeedRows));

  return rows.map(({ item }) => toUserFeedItem(item));
});

const enrichFeedLoots = Effect.fn("feed.enrich-loots")(function* (
  database: Pick<typeof ApiDatabase.Service, "select">,
  items: ReadonlyArray<UserFeedItem>,
) {
  const ids = [
    ...new Set(
      items.flatMap((item) => (item.type === "loot" ? [item.lootId] : [])),
    ),
  ];

  const summaries =
    yield* makeLootQueryPersistence(database).readVisibleSummaries(ids);

  return items.map((item): UserFeedItem => {
    if (item.type !== "loot") return item;
    const summary = summaries.get(item.lootId);

    return summary ? { ...item, summary } : item;
  });
});

export const makeUserFeed = (database: typeof ApiDatabase.Service) =>
  Effect.fn("users.feed")(function* (
    discordId: string,
    query: UserFeedQuery = {},
  ) {
    const now = yield* Clock.currentTimeMillis;

    const generatedAt = new Date(now).toISOString(),
      windowStart = new Date(now - 86400000).toISOString();

    const excludedGuildIds = new Set(query.excludedGuildIds);

    const scopes = (yield* loadUserLootScopes(database, discordId)).filter(
      ({ guild }) => !excludedGuildIds.has(guild.id),
    );

    if (!scopes.length)
      return { generatedAt, windowStart, items: [] } satisfies UserFeedResponse;

    const items = yield* readFeedItems(
      database,
      buildUserFeedQuery(scopes, discordId, windowStart, undefined, query),
    );

    return {
      generatedAt,
      windowStart,
      items: yield* enrichFeedLoots(database, items),
    } satisfies UserFeedResponse;
  });

export const readPublishedFeedEntry = Effect.fn("feed.read-published-entry")(
  function* (
    database: Pick<typeof ApiDatabase.Service, "select" | "execute">,
    guildId: string,
    selection: NonNullable<Parameters<typeof buildUserFeedQuery>[3]>,
  ) {
    const [guild] = yield* database
      .select()
      .from(guildTable)
      .where(eq(guildTable.id, guildId));

    if (!guild) return undefined;

    const cutoff = new Date(
      (yield* Clock.currentTimeMillis) - 86400000,
    ).toISOString();

    const items = yield* readFeedItems(
      database,
      buildUserFeedQuery(
        [{ guild, roles: [] }],
        guild.ownerId,
        cutoff,
        selection,
      ),
    );

    return (yield* enrichFeedLoots(database, items))[0];
  },
);
