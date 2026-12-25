import { adapterOperation } from "@lootlog/instrumentation/operation";
import {
  type LootSummary,
  LootShareResponse,
} from "@lootlog/protocol/loot-summary";
import {
  mapItem,
  mapPlayer,
  mapNpc,
} from "#src/loots/query/loot-snapshot-mappers";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  max,
  sql,
  sum,
} from "drizzle-orm";
import { Effect, Schema } from "effect";
import {
  planPerExecution,
  type ApiDatabase,
} from "#src/database/drizzle/database";
import { containsPattern } from "#src/shared/sql-like";
import { makeLootRowReads } from "#src/loots/query/loot-query-rows";
import {
  itemSnapshotTable,
  lootItemTable,
  lootTable,
  npcSnapshotTable,
  organizationLootRecordTable,
  playerSnapshotTable,
} from "#src/database/drizzle/loot.schema";
import {
  buildLootQueryConditions,
  eventLootTargets,
  lootQuerySource,
  organizationLootRecordQuerySource,
  LOOT_SEARCH_SNAPSHOT_LIMIT,
  lootSearchMatchesNothing,
  type LootQueryFilters,
  type LootQueryVisibilityRole,
  type ResolvedLootQueryFilters,
  type ResolvedLootSearch,
} from "#src/loots/query/loot-query-filter";

export const makeLootQueryPersistence = (
  database: Pick<typeof ApiDatabase.Service, "select">,
) => {
  const protect = adapterOperation("loots.drizzle");

  const findItemSnapshotIds = (names: ReadonlyArray<string>) =>
    names.length === 0
      ? Effect.succeed([])
      : protect(
          "loots.query.item-snapshots",
          database
            .select({ id: itemSnapshotTable.id })
            .from(itemSnapshotTable)
            .where(inArray(itemSnapshotTable.name, [...names])),
        );

  const findNpcNameSnapshotIds = (names: ReadonlyArray<string>) =>
    protect(
      "loots.query.npc-snapshots",
      database
        .select({ id: npcSnapshotTable.id })
        .from(npcSnapshotTable)
        .where(inArray(npcSnapshotTable.name, [...names]))
        .pipe(Effect.map((rows) => rows.map(({ id }) => id))),
    );

  const searchSnapshotSources = {
    item: itemSnapshotTable,
    npc: npcSnapshotTable,
    player: playerSnapshotTable,
  } as const;

  const findSearchSnapshotIds = (
    relation: keyof typeof searchSnapshotSources,
    pattern: string,
  ) => {
    const source = searchSnapshotSources[relation];

    return protect(
      `loots.query.search-${relation}-snapshots`,
      database
        .select({ id: source.id })
        .from(source)
        .where(ilike(source.name, pattern))
        .limit(LOOT_SEARCH_SNAPSHOT_LIMIT + 1)
        .pipe(
          Effect.map((rows) =>
            rows.length > LOOT_SEARCH_SNAPSHOT_LIMIT
              ? null
              : rows.map(({ id }) => id),
          ),
        ),
    );
  };

  const resolveSearch = Effect.fn("loots.query.resolve-search")(function* (
    search: string | undefined,
  ) {
    const value = search?.trim();

    if (!value) return undefined;
    const pattern = containsPattern(value);

    const [itemSnapshotIds, npcSnapshotIds, playerSnapshotIds] =
      yield* Effect.all(
        [
          findSearchSnapshotIds("item", pattern),
          findSearchSnapshotIds("npc", pattern),
          findSearchSnapshotIds("player", pattern),
        ] as const,
        { concurrency: "unbounded" },
      );

    return {
      pattern: value,
      itemSnapshotIds,
      npcSnapshotIds,
      playerSnapshotIds,
    } satisfies ResolvedLootSearch;
  });

  const resolveQueryFilters = Effect.fn("loots.query.resolve-filters")(
    function* (filters: LootQueryFilters) {
      const { npcs, search, ...rest } = filters;

      const [npcNameSnapshotIds, resolvedSearch] = yield* Effect.all(
        [
          npcs?.length ? findNpcNameSnapshotIds(npcs) : Effect.undefined,
          resolveSearch(search),
        ] as const,
        { concurrency: "unbounded" },
      );

      return {
        ...rest,
        npcNameSnapshotIds,
        search: resolvedSearch,
      } satisfies ResolvedLootQueryFilters;
    },
  );

  const activeOrganizationRecord = (guildId: string) =>
    and(
      eq(organizationLootRecordTable.lootId, lootTable.id),
      eq(organizationLootRecordTable.guildId, guildId),
      isNull(organizationLootRecordTable.archivedAt),
    );

  const activeRecordsOfOrganization = (guildId: string) =>
    and(
      eq(organizationLootRecordTable.guildId, guildId),
      isNull(organizationLootRecordTable.archivedAt),
    );

  const findIds = (options: {
    readonly guildId: string;
    readonly permissions: ReadonlyArray<string>;
    readonly roles: ReadonlyArray<LootQueryVisibilityRole>;
    readonly filters: LootQueryFilters;
    readonly limit: number;
  }) =>
    resolveQueryFilters(options.filters).pipe(
      Effect.flatMap((filters) =>
        filters.search && lootSearchMatchesNothing(filters.search)
          ? Effect.succeed<Array<number>>([])
          : protect(
              "loots.query.ids",
              database
                .select({ id: organizationLootRecordTable.lootId })
                .from(organizationLootRecordTable)
                .where(
                  and(
                    activeRecordsOfOrganization(options.guildId),
                    ...buildLootQueryConditions(
                      organizationLootRecordQuerySource,
                      filters,
                      options.permissions,
                      options.roles,
                    ),
                  ),
                )
                .orderBy(desc(organizationLootRecordTable.lootId))
                .limit(options.limit)
                .pipe(
                  planPerExecution,
                  Effect.map((rows) => rows.map(({ id }) => id)),
                ),
            ),
      ),
    );

  const countRarity = (
    rarity: NonNullable<typeof itemSnapshotTable.$inferSelect.rarity>,
  ) =>
    sql<number>`count(*) filter (where ${eq(itemSnapshotTable.rarity, rarity)})`.mapWith(
      Number,
    );

  const summarizeEventLoots = (options: {
    readonly guildId: string;
    readonly permissions: ReadonlyArray<string>;
    readonly roles: ReadonlyArray<LootQueryVisibilityRole>;
    readonly filters: LootQueryFilters;
  }) =>
    resolveQueryFilters(options.filters).pipe(
      Effect.flatMap((filters) => {
        if (!filters.eventScope || !filters.eventScope.heroIds.length)
          return Effect.succeed({
            lootCount: 0,
            npcs: [],
            rarityTotals: { unique: 0, heroic: 0, legendary: 0 },
          });

        const total = (rarity: Parameters<typeof countRarity>[0]) =>
          sql<number>`sum(${countRarity(rarity)}) over ()`
            .mapWith(Number)
            .as("total_" + rarity.toLowerCase());

        const lootRarities = database
          .select({
            lootId: lootTable.id,
            unique: countRarity("UNIQUE").as("unique_items"),
            heroic: countRarity("HEROIC").as("heroic_items"),
            legendary: countRarity("LEGENDARY").as("legendary_items"),
            allUnique: total("UNIQUE"),
            allHeroic: total("HEROIC"),
            allLegendary: total("LEGENDARY"),
            lootCount: sql<number>`count(*) over ()`.as("loot_count"),
          })
          .from(lootTable)
          .innerJoin(
            organizationLootRecordTable,
            activeOrganizationRecord(options.guildId),
          )
          .leftJoin(lootItemTable, eq(lootItemTable.lootId, lootTable.id))
          .leftJoin(
            itemSnapshotTable,
            eq(itemSnapshotTable.id, lootItemTable.itemSnapshotId),
          )
          .where(
            and(
              ...buildLootQueryConditions(
                lootQuerySource,
                filters,
                options.permissions,
                options.roles,
              ),
            ),
          )
          .groupBy(lootTable.id)
          .as("loot_rarities");

        const matches = eventLootTargets(
          filters.eventScope,
          lootRarities.lootId,
        ).as("event_loot_targets");

        return protect(
          "loots.query.npc-summary",
          database
            .select({
              heroId: matches.heroId,
              encounters: count(),
              unique: sum(lootRarities.unique).mapWith(Number),
              heroic: sum(lootRarities.heroic).mapWith(Number),
              legendary: sum(lootRarities.legendary).mapWith(Number),
              lootCount: max(lootRarities.lootCount).mapWith(Number),
              allUnique: max(lootRarities.allUnique).mapWith(Number),
              allHeroic: max(lootRarities.allHeroic).mapWith(Number),
              allLegendary: max(lootRarities.allLegendary).mapWith(Number),
            })
            .from(lootRarities)
            .innerJoinLateral(matches, sql`true`)
            .groupBy(matches.heroId)
            .pipe(
              planPerExecution,
              Effect.map((rows) => ({
                lootCount: rows[0]?.lootCount ?? 0,
                rarityTotals: {
                  unique: rows[0]?.allUnique ?? 0,
                  heroic: rows[0]?.allHeroic ?? 0,
                  legendary: rows[0]?.allLegendary ?? 0,
                },
                npcs: rows.map(
                  ({ heroId, encounters, unique, heroic, legendary }) => ({
                    heroId,
                    encounters,
                    unique,
                    heroic,
                    legendary,
                  }),
                ),
              })),
            ),
        );
      }),
    );

  const {
    selectLoots,
    selectItems,
    selectPlayers,
    selectNpcs,
    selectSubmissions,
    selectMapPlayers,
    selectCommentCounts,
    selectLikes,
    selectStandingDraws,
  } = makeLootRowReads(database);

  const hydrate = (guildId: string, lootIds: ReadonlyArray<number>) => {
    if (lootIds.length === 0) return Effect.succeed([]);

    return protect(
      "loots.query.hydrate",
      Effect.all(
        [
          selectLoots(lootIds),
          selectItems(lootIds),
          selectPlayers(lootIds),
          selectNpcs(lootIds),
          selectSubmissions(guildId, lootIds),
          selectCommentCounts(guildId, lootIds),
          selectMapPlayers(guildId, lootIds),
          selectLikes(guildId, lootIds),
          selectStandingDraws(guildId, lootIds),
        ] as const,
        { concurrency: "unbounded" },
      ).pipe(
        Effect.map(
          ([
            loots,
            items,
            players,
            npcs,
            submissions,
            commentCounts,
            mapPlayers,
            likes,
            standingDraws,
          ]) => {
            const itemsByLoot = Map.groupBy(items, ({ lootId }) => lootId);
            const playersByLoot = Map.groupBy(players, ({ lootId }) => lootId);

            const mapPlayersByLoot = Map.groupBy(
              mapPlayers,
              ({ lootId }) => lootId,
            );

            const npcsByLoot = Map.groupBy(npcs, ({ lootId }) => lootId);

            const submissionsByLoot = Map.groupBy(
              submissions,
              ({ lootId }) => lootId,
            );

            const likesByLoot = Map.groupBy(likes, ({ lootId }) => lootId);

            const drawsByLoot = Map.groupBy(
              standingDraws,
              ({ lootId }) => lootId,
            );

            const commentsByLoot = new Map(
              commentCounts.map(
                (entry) => [entry.lootId, entry.count] as const,
              ),
            );

            return loots.map((loot) => ({
              ...loot,
              mapPlayersSnapshot:
                mapPlayersByLoot
                  .get(loot.id)
                  ?.map(({ lootId: _lootId, ...player }) => player) ?? null,
              lootItems: (itemsByLoot.get(loot.id) ?? []).map(
                ({ lootId: _lootId, ...item }) => item,
              ),
              lootPlayers: (playersByLoot.get(loot.id) ?? []).map(
                ({ lootId: _lootId, ...player }) => player,
              ),
              lootNpcs: (npcsByLoot.get(loot.id) ?? []).map(
                ({ lootId: _lootId, ...npc }) => npc,
              ),
              submissions: submissionsByLoot.get(loot.id) ?? [],
              commentsCount: commentsByLoot.get(loot.id) ?? 0,
              likes: (likesByLoot.get(loot.id) ?? []).map(
                ({ lootId: _lootId, ...member }) => member,
              ),
              standingDraws: (drawsByLoot.get(loot.id) ?? []).map((draw) => ({
                drawId: draw.drawId,
                itemHid: draw.itemHid,
                winner: {
                  name: draw.winnerName,
                  prof: draw.winnerProf,
                  lvl: draw.winnerLvl,
                },
              })),
            }));
          },
        ),
      ),
    );
  };

  const findMany = (options: {
    readonly guildId: string;
    readonly permissions: ReadonlyArray<string>;
    readonly roles: ReadonlyArray<LootQueryVisibilityRole>;
    readonly filters: LootQueryFilters;
    readonly limit: number;
  }) =>
    Effect.flatMap(findIds(options), (lootIds) =>
      hydrate(options.guildId, lootIds),
    );

  const findOne = (options: {
    readonly guildId: string;
    readonly permissions: ReadonlyArray<string>;
    readonly roles: ReadonlyArray<LootQueryVisibilityRole>;
    readonly filters: LootQueryFilters;
  }) =>
    Effect.gen(function* () {
      const [lootId] = yield* findIds({ ...options, limit: 1 });

      if (lootId === undefined) return null;
      const [loot] = yield* hydrate(options.guildId, [lootId]);

      return loot ?? null;
    });

  const resolveItemByHid = (options: {
    readonly guildId: string;
    readonly permissions: ReadonlyArray<string>;
    readonly roles: ReadonlyArray<LootQueryVisibilityRole>;
    readonly hid: string;
    readonly world?: string;
  }) =>
    Effect.gen(function* () {
      const [lootId] = yield* findIds({
        ...options,
        filters: { hid: options.hid, world: options.world },
        limit: 1,
      });

      if (lootId === undefined) return null;

      const rows = yield* protect(
        "loots.query.resolve-item",
        database
          .select({
            hid: lootItemTable.hid,
            instanceStat: lootItemTable.instanceStat,
            itemSnapshot: itemSnapshotTable,
          })
          .from(lootItemTable)
          .innerJoin(
            itemSnapshotTable,
            eq(itemSnapshotTable.id, lootItemTable.itemSnapshotId),
          )
          .where(
            and(
              eq(lootItemTable.lootId, lootId),
              eq(lootItemTable.hid, options.hid),
            ),
          )
          .orderBy(asc(lootItemTable.id))
          .limit(1),
      );

      return rows[0] ?? null;
    });

  const readVisibleSummaries = (ids: ReadonlyArray<number>) =>
    Effect.gen(function* () {
      if (ids.length === 0) return new Map<number, LootSummary>();

      const [loots, items, players, npcs] = yield* Effect.all(
        [
          selectLoots(ids),
          selectItems(ids),
          selectPlayers(ids),
          selectNpcs(ids),
        ],
        { concurrency: "unbounded" },
      );

      const summaries = new Map<number, LootSummary>();

      for (const loot of loots) {
        const lootShare = yield* Schema.decodeUnknownEffect(LootShareResponse)(
          loot.lootShare,
        );

        summaries.set(loot.id, {
          location: loot.location,
          lootShare,
          items: items.filter((item) => item.lootId === loot.id).map(mapItem),
          players: players
            .filter((player) => player.lootId === loot.id)
            .map(mapPlayer),
          npcs: npcs.filter((npc) => npc.lootId === loot.id).map(mapNpc),
        });
      }

      return summaries;
    });

  return {
    findIds,
    readVisibleSummaries,
    findItemSnapshotIds,
    findMany,
    findOne,
    resolveItemByHid,
    summarizeEventLoots,
  } as const;
};

export type LootQueryPersistence = ReturnType<typeof makeLootQueryPersistence>;
