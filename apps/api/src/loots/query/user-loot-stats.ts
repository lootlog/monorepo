import { DROP_SOURCE_BOSS_TYPES } from "@lootlog/domain/npc-type";
import { groupBy } from "es-toolkit";
import { DateTime, Effect } from "effect";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { and, desc, eq, gte, inArray, notInArray, or, sql } from "drizzle-orm";
import {
  lootPlayerTable,
  playerSnapshotTable,
} from "#src/database/drizzle/loot.schema";
import {
  userCharacterKillBucketTable,
  userKillBucketTable,
} from "#src/database/drizzle/kill-statistics.schema";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import type {
  UserLootStatsQuery,
  UserLootStatsResponse,
} from "#src/contracts/loots/schemas";
import { getKillAnalyticsRange } from "#src/kills/user-kill-analytics-query";
import {
  buildUserCaughtItemsQueries,
  buildUserLootIdsQuery,
  buildUserLootStatsQueries,
  runLootStatsQuery,
} from "#src/loots/query/loot-stats-query";
import {
  toLootStatsOverview,
  readLootStatsRarityTimeline,
  readLootStatsTopNpcs,
} from "#src/loots/query/loot-stats.service";
import {
  buildUserLootRecordCondition,
  loadUserLootScopes,
  userLootScopeAccess,
} from "#src/loots/query/user-loot-scopes";
import { comparePolish } from "@lootlog/domain/locale";
import { inIntArray } from "#src/shared/sql-array";

const empty: UserLootStatsResponse = {
  characters: [],
  overview: {
    totalLoots: 0,
    totalItems: 0,
    legendaryItems: 0,
    heroicItems: 0,
    avgItemLevel: 0,
    caughtLegendaryItems: 0,
  },
  timeline: [],
  topNpcs: [],
  legends: [],
  monsters: [],
};

type CaughtItem = { lootId: number; hid: string };

type UserCharacter = { world: string; accountId: string; characterId: string };

const characterKey = (character: UserCharacter) =>
  `${character.world}:${character.accountId}:${character.characterId}`;

const countCatches = (
  rows: readonly { world: string; caught_items: readonly CaughtItem[] }[],
  caughtCharacter:
    | ((caughtItem: CaughtItem) => Omit<UserCharacter, "world"> | undefined)
    | undefined,
) =>
  Object.values(
    groupBy(
      rows.flatMap((row) =>
        row.caught_items.flatMap((caughtItem) => {
          const character = caughtCharacter?.(caughtItem);

          return character ? [{ ...character, world: row.world }] : [];
        }),
      ),
      characterKey,
    ),
  ).flatMap((catches) => {
    const [character] = catches;

    return character ? [{ ...character, caught: catches.length }] : [];
  });

const readCharacterNames = (
  database: typeof ApiDatabase.Service,
  lootIds: readonly number[],
  characters: readonly UserCharacter[],
) =>
  Effect.gen(function* () {
    if (!characters.length) return new Map<string, string>();

    const snapshots = yield* runLootStatsQuery(
      "loot-stats.user-caught-characters",
      database
        .selectDistinctOn(
          [
            playerSnapshotTable.world,
            playerSnapshotTable.accountId,
            playerSnapshotTable.characterId,
          ],
          {
            world: playerSnapshotTable.world,
            accountId: playerSnapshotTable.accountId,
            characterId: playerSnapshotTable.characterId,
            name: playerSnapshotTable.name,
          },
        )
        .from(lootPlayerTable)
        .innerJoin(
          playerSnapshotTable,
          eq(playerSnapshotTable.id, lootPlayerTable.playerSnapshotId),
        )
        .where(
          and(
            inIntArray(lootPlayerTable.lootId, lootIds),
            sql`(${playerSnapshotTable.world}, ${playerSnapshotTable.accountId}, ${playerSnapshotTable.characterId}) IN (SELECT * FROM unnest(${sql.param(characters.map((character) => character.world))}::text[], ${sql.param(characters.map((character) => character.accountId))}::int[], ${sql.param(characters.map((character) => character.characterId))}::int[]))`,
          ),
        )
        .orderBy(
          playerSnapshotTable.world,
          playerSnapshotTable.accountId,
          playerSnapshotTable.characterId,
          desc(playerSnapshotTable.createdAt),
        ),
    );

    return new Map(
      snapshots.map((snapshot) => [
        characterKey({
          world: snapshot.world,
          accountId: String(snapshot.accountId),
          characterId: String(snapshot.characterId),
        }),
        snapshot.name,
      ]),
    );
  });

const selectLootParticipants = (
  rows: Effect.Success<ReturnType<typeof buildUserLootIdsQuery>>,
  excluded: ReadonlySet<string>,
) => {
  const roster = new Map<string, (typeof rows)[number]>();
  const included = new Set<number>();

  for (const row of rows) {
    const key = `${row.world}:${row.characterId}`;
    const previous = roster.get(key);

    if (!previous || previous.createdAt < row.createdAt) roster.set(key, row);

    if (!excluded.has(key)) included.add(row.lootId);
  }

  return {
    lootIds: [...included],
    characters: [...roster.values()].map(({ world, characterId, name }) => ({
      world,
      characterId: String(characterId),
      name,
    })),
  };
};

const killScope = (
  characterId: number | undefined,
  excluded: ReadonlySet<string>,
) => {
  if (characterId === undefined && !excluded.size)
    return { killBuckets: userKillBucketTable };

  const table = userCharacterKillBucketTable;

  return {
    killBuckets: table,
    characterCondition: and(
      characterId === undefined
        ? undefined
        : eq(table.characterId, String(characterId)),
      excluded.size
        ? notInArray(sql`${table.world} || ':' || ${table.characterId}`, [
            ...excluded,
          ])
        : undefined,
    ),
  };
};

export const makeUserLootStats = (database: typeof ApiDatabase.Service) =>
  Effect.fn("loots.user-stats")(function* (
    discordId: string,
    query: UserLootStatsQuery,
  ) {
    const days = query.days ?? 30;
    const range = getKillAnalyticsRange(yield* DateTime.now, days);
    const scopes = yield* loadUserLootScopes(database, discordId);

    const characterId =
      query.characterId === undefined
        ? undefined
        : Number.parseInt(query.characterId, 10);

    if (
      !scopes.some((scope) => userLootScopeAccess(scope, discordId)) ||
      (characterId !== undefined && !Number.isSafeInteger(characterId))
    )
      return empty;

    const loots = yield* runLootStatsQuery(
      "loot-stats.user-loots",
      buildUserLootIdsQuery(database, {
        discordId,
        start: range.start,
        world: query.world,
        characterId,
        visibleRecord: buildUserLootRecordCondition(scopes, discordId),
      }),
    );

    const excluded = new Set(query.excludedCharacters?.split(","));

    const { lootIds, characters: roster } = selectLootParticipants(
      loots,
      excluded,
    );

    const readLoots = Effect.gen(function* () {
      const characters = yield* database
        .select({
          accountId: userCharactersLootlogSettingsTable.accountId,
          characterId: userCharactersLootlogSettingsTable.characterId,
        })
        .from(userCharactersLootlogSettingsTable)
        .where(
          and(
            eq(userCharactersLootlogSettingsTable.userId, discordId),
            query.characterId === undefined
              ? undefined
              : eq(
                  userCharactersLootlogSettingsTable.characterId,
                  query.characterId,
                ),
          ),
        );

      const charactersByShareKey = new Map(
        characters.map((character) => [
          `${character.characterId}${character.accountId}`,
          character,
        ]),
      );

      const shareKeys = [...charactersByShareKey.keys()];

      const caughtItems = buildUserCaughtItemsQueries(database, {
        lootIds,
        shareKeys,
      });

      const [soloLoots, shares] = yield* Effect.all(
        [
          runLootStatsQuery(
            "loot-stats.user-solo-loots",
            caughtItems.soloLoots,
          ),
          shareKeys.length
            ? runLootStatsQuery(
                "loot-stats.user-shared-items",
                caughtItems.sharedItems,
              )
            : Effect.succeed([]),
        ] as const,
        { concurrency: "unbounded" },
      );

      const sharedItems = shares.filter(
        ({ world, share: [key] }) =>
          !excluded.has(
            `${world}:${charactersByShareKey.get(key)?.characterId}`,
          ),
      );

      const queries = buildUserLootStatsQueries(database, {
        lootIds,
        soloLootIds: soloLoots.map(({ lootId }) => lootId),
        sharedItems: sharedItems.map(({ lootId, share: [, hid] }) => ({
          lootId,
          hid,
        })),
        truncUnit: days > 30 ? "week" : "day",
      });

      const [[overviewRow], { timeline }, topNpcs, legendRows] =
        yield* Effect.all(
          [
            runLootStatsQuery("loot-stats.overview", queries.overview),
            readLootStatsRarityTimeline(queries.timeline),
            readLootStatsTopNpcs(queries.topNpcs),
            runLootStatsQuery("loot-stats.user-legends", queries.legends),
          ] as const,
          { concurrency: "unbounded" },
        );

      const soloCharacters = new Map(
        soloLoots.map(({ lootId, accountId, characterId }) => [
          lootId,
          { accountId: String(accountId), characterId: String(characterId) },
        ]),
      );

      const sharedCharacters = new Map(
        sharedItems.flatMap(({ lootId, share: [shareKey, hid] }) => {
          const character = charactersByShareKey.get(shareKey);

          return character ? [[`${lootId}:${hid}`, character] as const] : [];
        }),
      );

      const caughtCharacter = (caughtItem: CaughtItem) =>
        sharedCharacters.get(`${caughtItem.lootId}:${caughtItem.hid}`) ??
        soloCharacters.get(caughtItem.lootId);

      const overview = {
        ...toLootStatsOverview(overviewRow),
        caughtLegendaryItems: Number(overviewRow?.caught_legendary_items ?? 0),
      };

      return { overview, timeline, topNpcs, legendRows, caughtCharacter };
    });

    const lootStats = lootIds.length ? yield* readLoots : undefined;
    const legendRows = lootStats?.legendRows ?? [];
    const caughtCharacter = lootStats?.caughtCharacter;

    const monsterKey = (row: { world: string; name: string }) =>
      `${row.world}:${row.name}`;

    const legendMonsterKey = (row: (typeof legendRows)[number]) =>
      monsterKey({ world: row.world, name: row.npc_name });

    const legendMonsters = Object.values(
      groupBy(legendRows, legendMonsterKey),
    ).flatMap(([row]) => (row ? [row] : []));

    const { killBuckets, characterCondition } = killScope(
      characterId,
      excluded,
    );

    const latest = <T>(column: AnyPgColumn) =>
      sql<T>`(array_agg(${column} order by ${killBuckets.periodStart} desc))[1]`;

    const legendGroups = Object.values(
      groupBy(legendRows, (row) => `${row.item_id}:${legendMonsterKey(row)}`),
    );

    const catchesByLegend = legendGroups.map((rows) =>
      countCatches(rows, caughtCharacter),
    );

    const [kills, characterNames] = yield* Effect.all(
      [
        runLootStatsQuery(
          "loot-stats.user-monster-kills",
          database
            .select({
              world: killBuckets.world,
              name: killBuckets.npcName,
              npcId: latest<number>(killBuckets.npcId),
              lvl: latest<number>(killBuckets.npcLvl),
              icon: latest<string | null>(killBuckets.npcIcon),
              kills: sql<number>`sum(${killBuckets.kills})`.mapWith(Number),
            })
            .from(killBuckets)
            .where(
              and(
                eq(killBuckets.discordUserId, discordId),
                gte(killBuckets.periodStart, sql`${range.start}::timestamptz`),
                query.world ? eq(killBuckets.world, query.world) : undefined,
                characterCondition,
                or(
                  inArray(killBuckets.npcType, [...DROP_SOURCE_BOSS_TYPES]),
                  legendMonsters.length
                    ? sql`(${killBuckets.world}, ${killBuckets.npcName}) IN (SELECT * FROM unnest(${sql.param(legendMonsters.map((row) => row.world))}::text[], ${sql.param(legendMonsters.map((row) => row.npc_name))}::text[]))`
                    : undefined,
                ),
              ),
            )
            .groupBy(killBuckets.world, killBuckets.npcName),
        ),
        readCharacterNames(
          database,
          lootIds,
          Object.values(groupBy(catchesByLegend.flat(), characterKey)).flatMap(
            ([character]) => (character ? [character] : []),
          ),
        ),
      ],
      { concurrency: "unbounded" },
    );

    const killsByMonster = new Map(kills.map((row) => [monsterKey(row), row]));

    const dropsByMonster = groupBy(legendRows, legendMonsterKey);

    const monsterNpcId = (key: string) =>
      killsByMonster.get(key)?.npcId ??
      Math.min(...(dropsByMonster[key] ?? []).map((row) => row.npc_id));

    const legends = legendGroups
      .flatMap((rows, index) => {
        const [row] = rows;

        if (!row) return [];
        const key = legendMonsterKey(row);

        return [
          {
            itemId: row.item_id,
            name: row.name,
            icon: row.icon,
            stat: row.stat,
            type: row.type,
            world: row.world,
            npc: {
              id: monsterNpcId(key),
              name: row.npc_name,
              lvl: row.npc_lvl,
              icon: row.npc_icon,
            },
            count: rows.reduce(
              (total, merged) => total + Number(merged.count),
              0,
            ),
            caught: rows.reduce((total, merged) => total + merged.caught, 0),
            caughtBy: (catchesByLegend[index] ?? [])
              .flatMap((character) => {
                const name = characterNames.get(characterKey(character));

                return name
                  ? [
                      {
                        characterId: character.characterId,
                        name,
                        caught: character.caught,
                      },
                    ]
                  : [];
              })
              .toSorted(
                (left, right) =>
                  right.caught - left.caught ||
                  comparePolish(left.name, right.name),
              ),
            npcKills: killsByMonster.get(key)?.kills ?? 0,
          },
        ];
      })
      .sort(
        (left, right) =>
          right.count - left.count ||
          right.caught - left.caught ||
          comparePolish(left.name, right.name),
      );

    const monsters = [
      ...new Set([...killsByMonster.keys(), ...Object.keys(dropsByMonster)]),
    ]
      .flatMap((key) => {
        const killed = killsByMonster.get(key);
        const drops = dropsByMonster[key] ?? [];
        const [drop] = drops;

        const monster = killed
          ? {
              world: killed.world,
              npc: {
                id: killed.npcId,
                name: killed.name,
                lvl: killed.lvl,
                icon: killed.icon,
              },
            }
          : drop && {
              world: drop.world,
              npc: {
                id: monsterNpcId(key),
                name: drop.npc_name,
                lvl: drop.npc_lvl,
                icon: drop.npc_icon,
              },
            };

        return monster
          ? [
              {
                ...monster,
                kills: killed?.kills ?? 0,
                legends: drops.reduce(
                  (total, row) => total + Number(row.count),
                  0,
                ),
                caught: drops.reduce((total, row) => total + row.caught, 0),
              },
            ]
          : [];
      })
      .sort(
        (left, right) =>
          right.kills - left.kills ||
          right.legends - left.legends ||
          comparePolish(left.npc.name, right.npc.name),
      );

    return {
      characters: roster,
      overview: lootStats?.overview ?? empty.overview,
      timeline: lootStats?.timeline ?? [],
      topNpcs: lootStats?.topNpcs ?? [],
      legends,
      monsters,
    } satisfies UserLootStatsResponse;
  });
