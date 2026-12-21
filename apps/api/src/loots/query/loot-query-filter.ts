import {
  eventHeroNpcTable as target,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { getShortnameByProf } from "@lootlog/domain/profession";
import type { ItemRarityEnum as ItemRarity } from "@lootlog/schema/item-rarity";
import type { NpcTypeEnum as NpcType } from "@lootlog/schema/npc-type";
import {
  and,
  eq,
  exists,
  gte,
  ilike,
  isNull,
  inArray,
  like,
  lt,
  lte,
  notLike,
  or,
  sql,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import { alias, QueryBuilder, type PgColumn } from "drizzle-orm/pg-core";
import {
  itemSnapshotTable,
  lootItemTable,
  lootNpcTable,
  lootPlayerTable,
  lootTable,
  npcSnapshotTable,
  organizationLootRecordTable,
  playerSnapshotTable,
} from "#src/database/drizzle/loot.schema";
import {
  lootNpcTypeCondition,
  lootRarityCondition,
} from "#src/loots/loot-record-facts";
import { buildLootNpcVisibilityCondition } from "#src/loots/loot-visibility";
import { containsPattern } from "#src/shared/sql-like";

export type EventLootScope = {
  readonly guildId: string;
  readonly eventId: string;
  readonly heroIds: readonly string[];
};

export type LootQueryFilters = {
  readonly eventScope?: EventLootScope;
  readonly npcTypes?: ReadonlyArray<NpcType>;
  readonly npcs?: ReadonlyArray<string>;
  readonly players?: ReadonlyArray<string>;
  readonly rarities?: ReadonlyArray<ItemRarity>;
  readonly professions?: ReadonlyArray<string>;
  readonly npcLevelMin?: number;
  readonly npcLevelMax?: number;
  readonly itemLevelMin?: number;
  readonly itemLevelMax?: number;
  readonly playerLevelMin?: number;
  readonly playerLevelMax?: number;
  readonly search?: string;
  readonly world?: string;
  readonly hid?: string;
  readonly itemSnapshotIds?: ReadonlyArray<number>;
  readonly cursor?: number | null;
  readonly createdAtMin?: string;
  readonly createdAtMax?: string;
  readonly lootId?: number;
};

export type LootQuerySource = {
  readonly lootId: PgColumn;
  readonly world: PgColumn;
  readonly createdAt: PgColumn;
};

export type LootQueryVisibilityRole = {
  readonly lvlRangeFrom: number | null;
  readonly lvlRangeTo: number | null;
  readonly permissions: ReadonlyArray<string>;
};

export type ResolvedLootSearch = {
  readonly pattern: string;
  readonly itemSnapshotIds: ReadonlyArray<number> | null;
  readonly npcSnapshotIds: ReadonlyArray<number> | null;
  readonly playerSnapshotIds: ReadonlyArray<number> | null;
};

export type ResolvedLootQueryFilters = Omit<
  LootQueryFilters,
  "npcs" | "search"
> & {
  readonly npcNameSnapshotIds?: ReadonlyArray<number>;
  readonly search?: ResolvedLootSearch;
};

export const LOOT_SEARCH_SNAPSHOT_LIMIT = 1000;

export const lootSearchMatchesNothing = (search: ResolvedLootSearch) =>
  search.itemSnapshotIds?.length === 0 &&
  search.npcSnapshotIds?.length === 0 &&
  search.playerSnapshotIds?.length === 0;

const query = new QueryBuilder();

export const eventLootTargets = (scope: EventLootScope, lootId: PgColumn) =>
  query
    .selectDistinct({ lootId: lootNpcTable.lootId, heroId: target.id })
    .from(target)
    .innerJoin(eventTable, eq(eventTable.id, target.eventId))
    .innerJoin(
      npcSnapshotTable,
      and(
        eq(npcSnapshotTable.name, target.npcName),
        eq(sql`${npcSnapshotTable.type}::text`, target.npcType),
        or(isNull(target.npcLvl), eq(npcSnapshotTable.lvl, target.npcLvl)),
      ),
    )
    .innerJoin(
      lootNpcTable,
      eq(lootNpcTable.npcSnapshotId, npcSnapshotTable.id),
    )
    .where(
      and(
        eq(lootNpcTable.lootId, lootId),
        eq(eventTable.guildId, scope.guildId),
        eq(target.eventId, scope.eventId),
        inArray(target.id, [...scope.heroIds]),
        or(
          isNull(target.npcId),
          isNull(lootNpcTable.runtimeNpcId),
          eq(lootNpcTable.runtimeNpcId, target.npcId),
        ),
      ),
    );

const queryPlayer = alias(lootPlayerTable, "query_lp");

const queryPlayerSnapshot = alias(playerSnapshotTable, "query_ps");

const queryNpc = alias(lootNpcTable, "query_ln");

const queryNpcSnapshot = alias(npcSnapshotTable, "query_ns");

const queryItem = alias(lootItemTable, "query_li");

const queryItemSnapshot = alias(itemSnapshotTable, "query_is");

const snapshotRelation = (
  relation: typeof queryPlayer | typeof queryNpc | typeof queryItem,
  snapshotId: PgColumn,
  snapshot:
    | typeof queryPlayerSnapshot
    | typeof queryNpcSnapshot
    | typeof queryItemSnapshot,
) => {
  const matches = (lootId: PgColumn, condition: SQL | undefined) =>
    condition
      ? exists(
          query
            .select({ id: relation.id })
            .from(relation)
            .innerJoin(snapshot, eq(snapshot.id, snapshotId))
            .where(and(eq(relation.lootId, lootId), condition)),
        )
      : undefined;

  const search = (
    lootId: PgColumn,
    ids: readonly number[] | null,
    pattern: string,
  ) => {
    if (ids === null) return matches(lootId, ilike(snapshot.name, pattern));

    if (!ids.length) return undefined;

    return exists(
      query
        .select({ id: relation.id })
        .from(relation)
        .where(and(eq(relation.lootId, lootId), inArray(snapshotId, [...ids]))),
    );
  };

  const matchingLootIds = (lootId: PgColumn, ids?: readonly number[]) => {
    if (!ids) return undefined;

    const lootIds = query
      .select({ lootId: relation.lootId })
      .from(relation)
      .where(inArray(snapshotId, [...ids]));

    return sql`${lootId} = any(array(${lootIds}))`;
  };

  return { matches, search, matchingLootIds };
};

const players = snapshotRelation(
  queryPlayer,
  queryPlayer.playerSnapshotId,
  queryPlayerSnapshot,
);

const npcs = snapshotRelation(
  queryNpc,
  queryNpc.npcSnapshotId,
  queryNpcSnapshot,
);

const items = snapshotRelation(
  queryItem,
  queryItem.itemSnapshotId,
  queryItemSnapshot,
);

const levelRange = (
  column: SQLWrapper,
  minimum: number | undefined,
  maximum: number | undefined,
) =>
  and(
    minimum === undefined ? undefined : gte(column, minimum),
    maximum === undefined ? undefined : lte(column, maximum),
  );

const relationConditions = (
  source: LootQuerySource,
  filters: ResolvedLootQueryFilters,
): Array<SQL | undefined> => [
  npcs.matches(
    source.lootId,
    levelRange(queryNpcSnapshot.lvl, filters.npcLevelMin, filters.npcLevelMax),
  ),
  items.matches(
    source.lootId,
    levelRange(
      queryItemSnapshot.lvl,
      filters.itemLevelMin,
      filters.itemLevelMax,
    ),
  ),
  players.matches(
    source.lootId,
    levelRange(queryPlayer.lvl, filters.playerLevelMin, filters.playerLevelMax),
  ),
  filters.players?.length
    ? players.matches(
        source.lootId,
        inArray(queryPlayerSnapshot.name, [...filters.players]),
      )
    : undefined,
  filters.npcNameSnapshotIds?.length === 0
    ? sql`false`
    : npcs.matchingLootIds(source.lootId, filters.npcNameSnapshotIds),
  filters.eventScope
    ? exists(eventLootTargets(filters.eventScope, source.lootId))
    : undefined,
  filters.npcTypes?.length
    ? lootNpcTypeCondition(
        organizationLootRecordTable.npcTypeMask,
        filters.npcTypes,
      )
    : undefined,
  filters.rarities?.length
    ? lootRarityCondition(
        organizationLootRecordTable.lootRarityMask,
        filters.rarities,
      )
    : undefined,
  filters.hid
    ? items.matches(source.lootId, eq(queryItem.hid, filters.hid))
    : undefined,
  items.matchingLootIds(source.lootId, filters.itemSnapshotIds),
];

const professionCondition = (
  lootId: PgColumn,
  professions: ReadonlyArray<string> | undefined,
) => {
  if (!professions?.length) return undefined;

  const shortnames = professions.flatMap((profession) => {
    const shortname = getShortnameByProf(profession);

    return shortname ? [shortname] : [];
  });

  if (shortnames.length === 0) return undefined;

  const condition = or(
    notLike(queryItemSnapshot.statRaw, "%reqp=%"),
    ...shortnames.map((shortname) =>
      like(sql`${queryItemSnapshot.statsSnapshot}->>'reqp'`, `%${shortname}%`),
    ),
  );

  return items.matches(lootId, condition);
};

const searchCondition = (
  lootId: PgColumn,
  search: ResolvedLootSearch | undefined,
) => {
  if (!search) return undefined;
  const pattern = containsPattern(search.pattern);

  return (
    or(
      items.search(lootId, search.itemSnapshotIds, pattern),
      npcs.search(lootId, search.npcSnapshotIds, pattern),
      players.search(lootId, search.playerSnapshotIds, pattern),
    ) ?? sql`false`
  );
};

export const lootQuerySource: LootQuerySource = {
  lootId: lootTable.id,
  world: lootTable.world,
  createdAt: lootTable.createdAt,
};

export const organizationLootRecordQuerySource: LootQuerySource = {
  lootId: organizationLootRecordTable.lootId,
  world: organizationLootRecordTable.lootWorld,
  createdAt: organizationLootRecordTable.lootCreatedAt,
};

export const buildLootQueryConditions = (
  source: LootQuerySource,
  filters: ResolvedLootQueryFilters,
  permissions: ReadonlyArray<string>,
  roles: ReadonlyArray<LootQueryVisibilityRole>,
) => [
  filters.world ? eq(source.world, filters.world) : undefined,
  filters.cursor ? lt(source.lootId, filters.cursor) : undefined,
  filters.lootId !== undefined ? eq(source.lootId, filters.lootId) : undefined,
  filters.createdAtMin
    ? gte(source.createdAt, new Date(filters.createdAtMin))
    : undefined,
  filters.createdAtMax
    ? lte(source.createdAt, new Date(filters.createdAtMax))
    : undefined,
  ...relationConditions(source, filters),
  professionCondition(source.lootId, filters.professions),
  searchCondition(source.lootId, filters.search),
  buildLootNpcVisibilityCondition(
    organizationLootRecordTable.npcVisibility,
    permissions,
    roles,
  ),
];
