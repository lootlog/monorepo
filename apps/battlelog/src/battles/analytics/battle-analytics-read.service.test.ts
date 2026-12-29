import { makeWithDefaults } from "drizzle-orm/effect-pglite";
import { afterAll, beforeAll, expect, it, mock } from "bun:test";
import { Redis } from "effect/persistence";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { Effect, ManagedRuntime, Schema } from "effect";
import {
  HeadToHeadPaginatedResponseDto,
  PlayerVsPlayerPaginatedResponseDto,
} from "#src/http-api/contracts/battles/analytics.schemas";
import { relations } from "#src/database/relations";
import { migratedDatabaseLayer } from "../../../test/migrated-database.js";
import { battles, battleWarriors, userCharacters } from "#src/database/schema";
import { createBattleId } from "#src/battles/battle-id";
import {
  syncBattleWarriorFilters,
  unusedRedisStore,
} from "../../../test/battle-fixtures.js";
import { makeBattleAnalyticsCache } from "./battle-analytics-cache.service.js";
import { makeBattleAnalyticsQuery } from "./battle-analytics-query.service.js";
import { makeBattleAnalyticsRead } from "./battle-analytics-read.service.js";
import { makeBattleAnalytics } from "./battle-analytics.service.js";
import type { HeadToHeadQuery } from "./query-battle-statistics.js";

const runtime = ManagedRuntime.make(migratedDatabaseLayer);

const dbEffect = makeWithDefaults({ relations });

let db: Effect.Success<typeof dbEffect>;

let reads: ReturnType<typeof makeBattleAnalyticsRead>;

let service: ReturnType<typeof makeBattleAnalytics>;

const namedBattleIds = new Map<string, string>();

const namedBattle = (name: string, createdAt: Date) => {
  const battle = createBattleId(createdAt.getTime());
  namedBattleIds.set(name, battle.id);

  return battle;
};

const idOf = (name: string) => {
  const id = namedBattleIds.get(name);

  if (!id) throw new Error(`Battle ${name} was not created`);

  return id;
};

const characters = ["hero-1", "hero-2"];

const cachedValues = new Map<string, string>();

const failInvalidation = mock(() =>
  Effect.fail(new Redis.RedisError({ cause: new Error("Redis unavailable") })),
);

const query = (overrides: Partial<HeadToHeadQuery> = {}): HeadToHeadQuery => ({
  size: 20,
  includeTotal: false,
  sortBy: "totalBattles",
  sortOrder: "desc",
  ...overrides,
});

const battleDate = (index: number) =>
  index === 4
    ? new Date("2024-01-05T23:30:00Z")
    : new Date(Date.UTC(2024, index < 8 ? 0 : 2, index + 1));

beforeAll(async () => {
  db = await runtime.runPromise(dbEffect);

  const cache = makeBattleAnalyticsCache({
    ...unusedRedisStore,
    del: failInvalidation,
    evalScript: <TResult>() =>
      // SAFETY: the analytics cache reads its generation script as a string.
      Effect.succeed("generation" as TResult),
    getOrSetJson: ({ key, factory, codec }) =>
      Effect.gen(function* () {
        const cached = cachedValues.get(key);

        if (cached !== undefined) return codec.parse(cached);
        const value = yield* factory;
        cachedValues.set(key, codec.stringify(value));

        return value;
      }),
  });

  const queryModule = makeBattleAnalyticsQuery(db);
  reads = makeBattleAnalyticsRead(db, queryModule);
  service = makeBattleAnalytics(reads, cache, queryModule, (effect) => effect);
  await runtime.runPromise(
    db.insert(userCharacters).values(
      characters.map((characterId) => ({
        userId: "owner",
        characterId,
        world: "alpha",
        name: characterId,
      })),
    ),
  );

  for (let index = 0; index < 14; index++) {
    const { id, createdAt } = namedBattle(
      `battle-${String(index).padStart(2, "0")}`,
      battleDate(index),
    );

    const characterId = characters[index % 2]!;
    const owner = index === 13 ? "foreign" : "owner";
    const isLoss = index % 3 === 0;
    await runtime.runPromise(
      db.insert(battles).values({
        id,
        userId: owner,
        accountId: "account",
        characterId,
        world: index === 10 ? "beta" : "alpha",
        createdAt,
        type: index === 11 ? "group" : "1v1",
        duration: 100 + index * 13,
        winner: isLoss ? "Opponent" : "Hero",
        loser: isLoss ? "Hero" : "Opponent",
        winningTeam: isLoss ? 2 : 1,
        losingTeam: index === 6 ? 3 : isLoss ? 1 : 2,
        hasFlee: index === 4,
        matchmaking: index !== 2,
        rating: index === 1 ? null : 1400 + index * 10,
        ratingDelta: index === 3 ? null : index % 4 === 0 ? 0 : index - 5,
        pointsGained: index % 3 === 0 ? null : index,
      }),
    );
    await runtime.runPromise(
      db.insert(battleWarriors).values({
        battleId: id,
        originalId: characterId,
        name: "Hero",
        icon: "hero.png",
        lvl: 100,
        prof: "w",
        team: 1,
        turns: 10,
        ph: index % 3 === 0 ? 0 : 5,
        fireDamage: 20 + index,
        woundDamageTaken: 3,
      }),
    );

    if (index !== 12)
      await runtime.runPromise(
        db.insert(battleWarriors).values({
          battleId: id,
          originalId: `opponent-${index % 3}`,
          name: `Opponent ${index}`,
          icon: `${index}.png`,
          lvl: 90 + index,
          prof: index % 2 === 0 ? "m" : "p",
          team: 2,
          turns: 8,
          frostDamage: index === 8 ? 17 : 30 + index,
          fireDamage: index === 8 ? 99 : 0,
        }),
      );
  }

  await runtime.runPromise(syncBattleWarriorFilters(db));
});

afterAll(() => runtime.dispose());

it("separates profession statistics by character, level and matchmaking in a warm cache", async () => {
  cachedValues.clear();

  const total = async (filters: Partial<HeadToHeadQuery>) => {
    const rows = await runtime.runPromise(
      service.calculateProfessionWinRate(
        { world: "alpha", ...filters },
        "owner",
      ),
    );

    return rows.reduce((count, row) => count + row.totalBattles, 0);
  };

  expect(await total({})).toBe(8);
  await expect(total({ characterId: "all" })).rejects.toThrow(
    ResourceNotFoundError,
  );
  expect(await total({ minLevel: 95 })).toBe(4);
  expect(await total({ matchmaking: false })).toBe(1);
  expect(await total({ matchmaking: true })).toBe(7);
  expect(await total({})).toBe(8);
});

it("returns empty metrics and pages to a user without characters", async () => {
  const user = "no-characters";
  const filters = query({ size: 10 });

  expect(
    await runtime.runPromise(service.calculateProfessionWinRate(filters, user)),
  ).toEqual([]);
  expect(
    await runtime.runPromise(service.getPhGrowthTimeSeries(filters, user)),
  ).toEqual([]);
  expect(
    await runtime.runPromise(service.getRatingGrowthTimeSeries(filters, user)),
  ).toEqual([]);
  expect(
    await runtime.runPromise(service.getHeadToHead(filters, user)),
  ).toMatchObject({
    records: [],
    pagination: { size: 10, hasNext: false },
  });
  expect(
    await runtime.runPromise(
      service.getPlayerVsPlayerBattles(
        { ...filters, opponentId: "opponent-1" },
        user,
      ),
    ),
  ).toMatchObject({
    battles: [],
    pagination: { size: 10, hasNext: false },
  });
});

it("keeps analytics invalidation best effort when Redis is down", async () => {
  await expect(
    runtime.runPromise(service.invalidateAnalyticsCache("owner")),
  ).resolves.toBeUndefined();
  expect(failInvalidation).toHaveBeenCalledTimes(1);
});

it("shares opponent aggregates across pages and navigates PvP history in both directions", async () => {
  cachedValues.clear();
  const requiredCursor = Schema.decodeUnknownSync(Schema.String);
  const filtersQuery = query({ size: 1, includeTotal: true });

  const first = await runtime.runPromise(
    service.getHeadToHead(filtersQuery, "owner"),
  );

  const afterFirst = cachedValues.size;

  const discord = await runtime.runPromise(
    service.getHeadToHead(query(), "owner", true),
  );

  expect(
    discord.records.find((row) => row.opponentId === "opponent-2")
      ?.totalRatingDelta,
  ).toBe(0);
  expect(
    discord.records.find((row) => row.opponentId === "opponent-1")
      ?.totalRatingDelta,
  ).toBe(3);

  const next = await runtime.runPromise(
    service.getHeadToHead(
      {
        ...filtersQuery,
        cursor: requiredCursor(first.pagination.nextCursor),
      },
      "owner",
    ),
  );

  expect(cachedValues.size).toBe(afterFirst);
  expect(next.records[0]?.opponentId).not.toBe(first.records[0]?.opponentId);
  expect(
    (
      await runtime.runPromise(
        service.getHeadToHead(
          {
            ...filtersQuery,
            cursor: requiredCursor(next.pagination.previousCursor),
          },
          "owner",
        ),
      )
    ).records,
  ).toEqual(first.records);
  const pvpQuery = { ...filtersQuery, opponentId: "opponent-1" };

  const pvpFirst = await runtime.runPromise(
    service.getPlayerVsPlayerBattles(pvpQuery, "owner"),
  );

  const pvpNext = await runtime.runPromise(
    service.getPlayerVsPlayerBattles(
      {
        ...pvpQuery,
        cursor: requiredCursor(pvpFirst.pagination.nextCursor),
      },
      "owner",
    ),
  );

  const preview = await runtime.runPromise(
    service.getPlayerVsPlayerBattles(
      { ...pvpQuery, includeTotal: false },
      "owner",
    ),
  );

  expect(preview.battles).toEqual(pvpFirst.battles);
  expect(preview.pagination.nextCursor).toBe(pvpFirst.pagination.nextCursor);
  expect(preview.pagination).not.toHaveProperty("total");
  expect(pvpNext.pagination.total).toBe(pvpFirst.pagination.total);
  expect(pvpNext.battles[0]?.battleId).not.toBe(pvpFirst.battles[0]?.battleId);
  expect(
    (
      await runtime.runPromise(
        service.getPlayerVsPlayerBattles(
          {
            ...pvpQuery,
            cursor: requiredCursor(pvpNext.pagination.previousCursor),
          },
          "owner",
        ),
      )
    ).battles,
  ).toEqual(pvpFirst.battles);

  for (const page of [first, next]) {
    for (const record of page.records) {
      expect(record).not.toHaveProperty("totalRatingDelta");
      expect(record).not.toHaveProperty("avgRatingDelta");
    }

    expect(() =>
      Schema.encodeUnknownSync(
        Schema.toCodecJson(HeadToHeadPaginatedResponseDto),
      )(page),
    ).not.toThrow();
  }

  for (const page of [pvpFirst, pvpNext]) {
    expect(() =>
      Schema.encodeUnknownSync(
        Schema.toCodecJson(PlayerVsPlayerPaginatedResponseDto),
      )(page),
    ).not.toThrow();
  }
});

it("counts each eligible group battle once and excludes foreign battles, draws and flees", async () => {
  const battleRows = Array.from({ length: 6 }, (_, index) => ({
    ...createBattleId(Date.UTC(2025, 0, 1)),
    userId: index === 5 ? "foreign" : "owner",
    accountId: "account",
    characterId: "hero-1",
    world: "combat-test",
    type: "group",
    duration: 100 + index,
    winner: "Winner",
    loser: "Loser",
    winningTeam: index === 2 ? 0 : index % 2 === 0 ? 1 : 2,
    losingTeam: index === 2 ? 0 : index % 2 === 0 ? 2 : 1,
    hasFlee: index === 3,
    ratingDelta: index % 2 === 0 ? 5 : -4,
  }));

  await runtime.runPromise(db.insert(battles).values(battleRows));
  await runtime.runPromise(
    db.insert(battleWarriors).values(
      battleRows.flatMap((battle, index) => [
        {
          battleId: battle.id,
          originalId: "hero-1",
          name: "Hero",
          icon: "hero.gif",
          lvl: 100,
          prof: "w",
          team: 1,
          turns: 5,
          turnsLost: 1,
          ph: 5,
          damageDealtAfterDefensive: index % 2 === 0 ? 300 : 100,
          blockedDamage: 20,
          damageTaken: 200,
        },
        {
          battleId: battle.id,
          originalId: "hero-2",
          name: "Ally",
          icon: "ally.gif",
          lvl: 200,
          prof: "p",
          team: 1,
          turns: 2,
        },
        {
          battleId: battle.id,
          originalId: "combat-opponent",
          name: "Enemy",
          icon: "enemy.gif",
          lvl: index === 4 ? 50 : 200,
          prof: "m",
          team: 2,
          turns: 2,
        },
      ]),
    ),
  );
  await runtime.runPromise(syncBattleWarriorFilters(db));

  const filters = query({
    world: "combat-test",
    minLevel: 180,
    maxLevel: 220,
    ph: true,
  });

  const actual = await runtime.runPromise(
    reads.getCombatProfile("owner", filters, characters),
  );

  expect(actual.summary).toMatchObject({
    totalBattles: 2,
    wins: 1,
    losses: 1,
    totalPH: 10,
    controlRate: 20,
    damagePerTurn: 40,
  });
});

it("selects the recorder among multiple owned participants and uses character order when recorder is absent", async () => {
  await runtime.runPromise(
    db.insert(battles).values(
      [
        {
          id: "selection-fallback",
          characterId: "outsider",
          winningTeam: 1,
          losingTeam: 2,
        },
        {
          id: "selection-recorder",
          characterId: "hero-2",
          winningTeam: 2,
          losingTeam: 1,
        },
      ].map(({ id, ...battle }) => ({
        ...battle,
        ...namedBattle(id, new Date("2025-02-01T00:00:00Z")),
        userId: "owner",
        accountId: "account",
        world: "combat-selection",
        type: "group",
        duration: 100,
        winner: "Winner",
        loser: "Loser",
      })),
    ),
  );

  for (const name of ["selection-recorder", "selection-fallback"]) {
    const battleId = idOf(name);

    const ids =
      name === "selection-recorder"
        ? ["hero-1", "hero-2"]
        : ["hero-2", "hero-1"];

    await runtime.runPromise(
      db.insert(battleWarriors).values(
        ids.map((originalId) => ({
          battleId,
          originalId,
          name: originalId,
          icon: "hero.gif",
          lvl: 100,
          prof: "w",
          team: originalId === "hero-1" ? 1 : 2,
          turns: 1,
          ph: originalId === "hero-1" ? 10 : 20,
        })),
      ),
    );
  }

  await runtime.runPromise(syncBattleWarriorFilters(db));

  const filters = query({ world: "combat-selection" });

  const actual = await runtime.runPromise(
    reads.getCombatProfile("owner", filters, characters),
  );

  expect(actual.summary).toMatchObject({
    totalBattles: 2,
    wins: 2,
    losses: 0,
    totalPH: 30,
  });
});

it("filters and sorts opponent records, breaking ties by latest battle", async () => {
  cachedValues.clear();

  const headToHead = async (overrides: Partial<HeadToHeadQuery>) =>
    (
      await runtime.runPromise(
        service.getHeadToHead(
          query({ matchmaking: true, ...overrides }),
          "owner",
        ),
      )
    ).records.map((record) => record.opponentId.replace("opponent-", ""));

  const expectedOrders: Array<
    [NonNullable<HeadToHeadQuery["sortBy"]>, "asc" | "desc", string]
  > = [
    ["wins", "asc", "021"],
    ["wins", "desc", "120"],
    ["losses", "asc", "120"],
    ["losses", "desc", "012"],
    ["totalBattles", "asc", "210"],
    ["totalBattles", "desc", "102"],
    ["winRate", "asc", "012"],
    ["winRate", "desc", "120"],
    ["lastBattleDate", "asc", "201"],
    ["lastBattleDate", "desc", "102"],
    ["totalRatingDelta", "asc", "210"],
    ["totalRatingDelta", "desc", "012"],
    ["avgRatingDelta", "asc", "210"],
    ["avgRatingDelta", "desc", "012"],
  ];

  for (const [sortBy, sortOrder, expected] of expectedOrders) {
    expect({
      sortBy,
      sortOrder,
      order: (await headToHead({ sortBy, sortOrder })).join(""),
    }).toEqual({ sortBy, sortOrder, order: expected });
  }

  expect(await headToHead({ search: "OPPONENT 1" })).toEqual(["1"]);
  expect(await headToHead({ minBattles: 3 })).toEqual(["1", "0"]);
  expect(await headToHead({ search: "opponent", minBattles: 4 })).toEqual([]);

  const {
    records: [record],
  } = await runtime.runPromise(
    service.getHeadToHead(
      query({ matchmaking: true, search: "Opponent 9" }),
      "owner",
    ),
  );

  expect(cachedValues.size).toBe(1);
  expect(record).toMatchObject({
    opponentId: "opponent-0",
    opponentName: "Opponent 9",
    opponentLvl: 99,
    wins: 0,
    losses: 3,
    totalBattles: 3,
    winRate: 0,
    totalRatingDelta: 5,
    avgRatingDelta: 2.5,
    lastBattleResult: "lost",
    lastBattleDate: "2024-03-10T00:00:00.000Z",
  });
});

it("keeps streaks and duration records on the same filtered duels, excluding flees and other owners", async () => {
  const records = await runtime.runPromise(
    reads.getBattleRecords("owner", query({ world: "alpha" }), characters),
  );

  expect(records).toEqual({
    streak: {
      current: { type: "losses", count: 2 },
      longest: { wins: 2, losses: 2 },
    },
    duration: {
      avgWinDuration: 160,
      avgLossDuration: 178,
      fastest: { battleId: idOf("battle-00"), duration: 100 },
      longest: { battleId: idOf("battle-12"), duration: 256 },
    },
  });
});

it("breaks duration ties by battle ID and reports the latest duel result", async () => {
  await runtime.runPromise(
    db.insert(battles).values(
      [
        { id: "latest-older-win", day: 1, winningTeam: 1, losingTeam: 2 },
        { id: "latest-newer-loss", day: 2, winningTeam: 2, losingTeam: 1 },
      ].map(({ day, id, ...battle }) => ({
        ...battle,
        ...namedBattle(id, new Date(Date.UTC(2025, 5, day))),
        userId: "owner",
        accountId: "account",
        characterId: "hero-1",
        world: "h2h-latest",
        type: "1v1",
        duration: 100,
        winner: "Winner",
        loser: "Loser",
        matchmaking: true,
      })),
    ),
  );
  await runtime.runPromise(
    db.insert(battleWarriors).values(
      ["latest-older-win", "latest-newer-loss"].map(idOf).flatMap((battleId) =>
        [
          { battleId, originalId: "hero-1", team: 1 },
          {
            battleId,
            originalId: "latest-opponent",
            team: 2,
          },
        ].map((warrior) => ({
          ...warrior,
          name: warrior.originalId,
          icon: "",
          lvl: 100,
          prof: "w",
          turns: 1,
        })),
      ),
    ),
  );
  await runtime.runPromise(syncBattleWarriorFilters(db));

  const filters = query({ matchmaking: true, world: "h2h-latest" });

  expect(
    await runtime.runPromise(
      reads.getBattleRecords("owner", filters, characters),
    ),
  ).toEqual({
    streak: {
      current: { type: "losses", count: 1 },
      longest: { wins: 1, losses: 1 },
    },
    duration: {
      avgWinDuration: 100,
      avgLossDuration: 100,
      fastest: { battleId: idOf("latest-older-win"), duration: 100 },
      longest: { battleId: idOf("latest-newer-loss"), duration: 100 },
    },
  });

  expect(
    await runtime.runPromise(reads.getHeadToHead("owner", filters, characters)),
  ).toMatchObject([
    {
      opponentId: "latest-opponent",
      wins: 1,
      losses: 1,
      lastBattleResult: "lost",
      lastBattleDate: "2025-06-02T00:00:00.000Z",
    },
  ]);
});

it("takes duel results, levels and PH from the right participants for battle records", async () => {
  const warrior = (originalId: string, team: number, lvl = 100, ph = 0) => ({
    originalId,
    team,
    lvl,
    ph,
  });

  const duels = [
    {
      id: "duel-own-recorder",
      characterId: "hero-2",
      duration: 10,
      winningTeam: 2,
      warriors: [warrior("hero-1", 1, 100, 5), warrior("hero-2", 2)],
    },
    {
      id: "duel-own-outside-recorder",
      characterId: "outsider",
      duration: 20,
      winningTeam: 1,
      warriors: [warrior("hero-1", 1), warrior("hero-2", 2)],
    },
    {
      id: "duel-extra-opponent",
      characterId: "outsider",
      duration: 30,
      winningTeam: 2,
      warriors: [
        warrior("first-opponent", 2, 50),
        warrior("hero-1", 1),
        warrior("second-opponent", 2, 300, 5),
      ],
    },
    {
      id: "duel-without-owner",
      characterId: "outsider",
      duration: 5,
      winningTeam: 1,
      warriors: [warrior("first-opponent", 1), warrior("second-opponent", 2)],
    },
    {
      id: "duel-draw",
      characterId: "hero-1",
      duration: 40,
      winningTeam: 0,
      warriors: [warrior("hero-1", 1), warrior("second-opponent", 2, 300)],
    },
    {
      id: "duel-unfinished",
      characterId: "hero-1",
      duration: 1,
      winningTeam: 0,
      unfinished: true,
      warriors: [warrior("hero-1", 1), warrior("second-opponent", 2, 300)],
    },
  ];

  await runtime.runPromise(
    db.insert(battles).values(
      duels.map(({ id, warriors: _warriors, ...battle }, index) => ({
        ...battle,
        ...namedBattle(id, new Date(Date.UTC(2025, 7, index + 1))),
        losingTeam: battle.winningTeam === 0 ? 0 : 3 - battle.winningTeam,
        userId: "owner",
        accountId: "account",
        world: "duel-participants",
        type: "1v1",
        winner: "Winner",
        loser: "Loser",
      })),
    ),
  );
  await runtime.runPromise(
    db.insert(battleWarriors).values(
      duels.flatMap(({ id, warriors }) =>
        warriors.map((participant) => ({
          ...participant,
          battleId: idOf(id),
          name: participant.originalId,
          icon: "",
          prof: "w",
          turns: 1,
        })),
      ),
    ),
  );
  await runtime.runPromise(syncBattleWarriorFilters(db));

  const records = (filters: Partial<HeadToHeadQuery>) =>
    runtime.runPromise(
      reads.getBattleRecords(
        "owner",
        query({ world: "duel-participants", ...filters }),
        characters,
      ),
    );

  expect(await records({})).toEqual({
    streak: {
      current: { type: "losses", count: 2 },
      longest: { wins: 2, losses: 2 },
    },
    duration: {
      avgWinDuration: 15,
      avgLossDuration: 35,
      fastest: { battleId: idOf("duel-own-recorder"), duration: 10 },
      longest: { battleId: idOf("duel-draw"), duration: 40 },
    },
  });

  expect(await records({ minLevel: 40, maxLevel: 60 })).toMatchObject({
    streak: { longest: { wins: 0, losses: 1 } },
    duration: {
      fastest: { battleId: idOf("duel-extra-opponent"), duration: 30 },
      longest: { battleId: idOf("duel-extra-opponent"), duration: 30 },
    },
  });

  expect(await records({ ph: true })).toMatchObject({
    streak: { longest: { wins: 1, losses: 0 } },
    duration: {
      fastest: { battleId: idOf("duel-own-recorder"), duration: 10 },
      longest: { battleId: idOf("duel-own-recorder"), duration: 10 },
    },
  });
});

it("keeps both battles across UTC midnight on the same Warsaw day in save order", async () => {
  const filters = {
    startDate: "2024-01-05T00:00:00Z",
    endDate: "2024-01-07T23:59:59Z",
  };

  expect(
    await runtime.runPromise(
      service.getRatingGrowthTimeSeries(filters, "owner"),
    ),
  ).toEqual([
    { date: "2024-01-06", ratings: [1440, 1450], deltas: [0, 0] },
    { date: "2024-01-07", ratings: [1460], deltas: [1] },
  ]);
  expect(
    await runtime.runPromise(service.getPhGrowthTimeSeries(filters, "owner")),
  ).toEqual([{ date: "2024-01-06", ph: [5, 5] }]);
});

it("keeps PH-filtered rating responses separate from unfiltered cached responses", async () => {
  const ratingResponses = (ph: boolean) => {
    const filters = query({ world: "alpha", ph });

    return runtime.runPromise(
      service.getRatingGrowthTimeSeries(filters, "owner"),
    );
  };

  const uncached = async (ph: boolean) => {
    cachedValues.clear();

    return ratingResponses(ph);
  };

  const unfiltered = await uncached(false);
  const filtered = await uncached(true);

  expect(filtered).not.toEqual(unfiltered);

  cachedValues.clear();

  for (const ph of [false, true, false])
    expect(await ratingResponses(ph)).toEqual(ph ? filtered : unfiltered);
});

it("returns empty PvP pages for oversized cursors without passing unrepresentable offsets to PostgreSQL", async () => {
  for (const length of [40, 400]) {
    const result = await runtime.runPromise(
      service.getPlayerVsPlayerBattles(
        {
          ...query({
            includeTotal: true,
            cursor: Buffer.from("9".repeat(length)).toString("base64"),
          }),
          opponentId: "opponent-1",
        },
        "owner",
      ),
    );

    expect(result.battles).toEqual([]);
    expect(result.pagination).toMatchObject({
      hasNext: false,
      hasPrev: true,
      total: 4,
    });
  }

  const all = await runtime.runPromise(
    service.getPlayerVsPlayerBattles(
      { ...query({ size: 1e40 }), opponentId: "opponent-1" },
      "owner",
    ),
  );

  expect(all.battles).toHaveLength(4);
});

it("pages only 1v1 battles against the requested opponent inside the level range, with packed stat fallback", async () => {
  const pvpQuery = {
    ...query({ minLevel: 93, maxLevel: 101 }),
    opponentId: "opponent-2",
    excludeBattleId: idOf("battle-05"),
  };

  const page = await runtime.runPromise(
    service.getPlayerVsPlayerBattles(pvpQuery, "owner"),
  );

  expect(page.pagination).not.toHaveProperty("total");

  const filtered = await runtime.runPromise(
    service.getPlayerVsPlayerBattles(
      {
        ...query({ minLevel: 95, maxLevel: 99, includeTotal: true }),
        opponentId: "opponent-1",
      },
      "owner",
    ),
  );

  expect(filtered.pagination.total).toBe(1);
  expect(page.battles).toMatchObject([
    {
      battleId: idOf("battle-08"),
      createdAt: "2024-03-09T00:00:00.000Z",
      winner: "Hero",
      ratingDelta: 0,
      userRating: 1480,
      userWarrior: { name: "Hero", fireDamage: 28, woundDamageTaken: 3 },
      opponentWarrior: {
        name: "Opponent 8",
        lvl: 98,
        prof: "m",
        fireDamage: 99,
        frostDamage: 17,
      },
    },
  ]);
});

it("aggregates combat metrics, skips flees and admits battles with any opponent in the level range", async () => {
  const combatBattles = [
    {
      id: "explicit-small-win",
      day: 1,
      won: true,
      damage: 100,
      levels: [300],
    },
    {
      id: "explicit-big-loss",
      day: 2,
      won: false,
      damage: 300,
      levels: [300, 80],
    },
    {
      id: "explicit-flee",
      day: 3,
      won: true,
      damage: 999,
      levels: [300],
      hasFlee: true,
    },
    {
      id: "explicit-out-of-range",
      day: 4,
      won: true,
      damage: 5000,
      levels: [80],
    },
  ];

  await runtime.runPromise(
    db.insert(battles).values(
      combatBattles.map((battle) => ({
        ...namedBattle(battle.id, new Date(Date.UTC(2025, 2, battle.day))),
        userId: "owner",
        accountId: "account",
        characterId: "hero-1",
        world: "combat-explicit",
        type: "group",
        duration: 100,
        winner: "Winner",
        loser: "Loser",
        winningTeam: battle.won ? 1 : 2,
        losingTeam: battle.won ? 2 : 1,
        hasFlee: battle.hasFlee ?? false,
        ratingDelta: 5,
      })),
    ),
  );
  await runtime.runPromise(
    db.insert(battleWarriors).values(
      combatBattles.flatMap((battle) => [
        {
          battleId: idOf(battle.id),
          originalId: "hero-1",
          name: "Hero",
          icon: "hero.gif",
          lvl: 300,
          prof: "w",
          team: 1,
          turns: 5,
          ph: 10,
          damageDealtAfterDefensive: battle.damage,
        },
        ...battle.levels.map((lvl, index) => ({
          battleId: idOf(battle.id),
          originalId: `explicit-opponent-${index}`,
          name: "Enemy",
          icon: "enemy.gif",
          lvl,
          prof: lvl === 300 ? "m" : "p",
          team: 2,
          turns: 5,
        })),
      ]),
    ),
  );
  await runtime.runPromise(syncBattleWarriorFilters(db));

  const profile = await runtime.runPromise(
    reads.getCombatProfile(
      "owner",
      query({ world: "combat-explicit", minLevel: 250, maxLevel: 350 }),
      characters,
    ),
  );

  expect(profile.summary).toMatchObject({
    totalBattles: 2,
    wins: 1,
    losses: 1,
    totalPH: 20,
    totalRatingDelta: 10,
    winRate: 50,
    avgTurns: 5,
    avgDuration: 100,
    damagePerTurn: 40,
  });
});
