import { afterEach, beforeEach, expect, it, setSystemTime } from "bun:test";
import { Effect, Schema } from "effect";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { countVisitedMaps } from "@lootlog/domain/hero-runs";
import { Capability } from "@lootlog/schema/permissions";
import { getHeroSightingKey } from "@lootlog/domain/hero-sightings";
import { heroRunTable } from "#src/database/drizzle/hero-run.schema";
import {
  type HeroRunResponse,
  StartHeroRunRequest,
} from "#src/contracts/hero-runs/schemas";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { timerTable } from "#src/database/drizzle/timer.schema";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import type { HeroSightingsGuildAccess } from "#src/hero-sightings/hero-sightings-data";
import { makeResetTimer } from "#src/timers/timer-reset.data-layer";
import { makeDeleteTimer } from "#src/timers/timer-delete.data-layer";
import { buildTimerKey } from "#src/timers/timer-key";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../test/organization-fixtures.js";
import { makeHeroSpotVisits } from "./hero-spot-visits.data-layer.js";
import { makeHeroRunReads } from "./hero-run-reads.data-layer.js";
import {
  closeKilledHeroRun,
  makeHeroRunWrites,
} from "./hero-runs.data-layer.js";

const startedAt = Date.parse("2026-12-02T12:00:00.000Z");

const minutesLater = (minutes: number) =>
  setSystemTime(new Date(startedAt + minutes * 60_000));

beforeEach(() => minutesLater(0));

afterEach(() => setSystemTime());

const world = "fobos";

const run = { world, heroName: "Mietek Żul" };

const spawnMap = (
  mapId: number,
  name: string,
  lvl: number,
  pos = [[1, 1]],
) => ({
  mapId,
  data: {
    mapId,
    name: `Mapa ${mapId}`,
    file: "map.png",
    width: 32,
    height: 32,
    gateways: [],
    spawns: [{ name, lvl, kind: "HERO" as const, pos }],
  },
});

const setup = async () => {
  const boundary = await createDatabaseBoundary();
  const { database } = boundary;

  await boundary.run(
    database
      .insert(guildTable)
      .values([
        createGuildFixture({ id: "a", name: "A", ownerId: "owner" }),
        createGuildFixture({ id: "b", name: "B", ownerId: "owner" }),
      ]),
  );
  await boundary.run(
    database.insert(memberTable).values(
      [1, 2].map((id) =>
        createMemberFixture({
          id,
          guildId: "a",
          userId: `discord-${id}`,
          globalUserId: `user-${id}`,
          name: `Runner ${id}`,
        }),
      ),
    ),
  );
  await boundary.run(
    database
      .insert(worldMapTable)
      .values([
        spawnMap(1, run.heroName, 25),
        spawnMap(2, run.heroName, 25),
        spawnMap(3, "Zły Przewodnik", 200),
      ]),
  );

  const guild = createGuildFixture({ id: "a", name: "A", ownerId: "owner" });

  const access = (
    id: number,
    options: { readonly guildId?: string; readonly maxLvl?: number } = {},
  ): HeroSightingsGuildAccess => ({
    userId: `user-${id}`,
    discordId: `discord-${id}`,
    guild: { ...guild, id: options.guildId ?? "a" },
    member: {
      ...createMemberFixture({ id, guildId: "a", userId: `discord-${id}` }),
      roles: [],
    },
    accessPolicy: createAccessPolicy({
      capabilities:
        options.maxLvl === undefined
          ? [Capability.ADMIN]
          : [Capability.LOOTLOG_HERO_SIGHTINGS_READ],
    }),
    roles:
      options.maxLvl === undefined
        ? []
        : [
            {
              id: "role",
              name: "Role",
              color: 0,
              position: 1,
              guildId: "a",
              permissions: [Capability.LOOTLOG_HERO_SIGHTINGS_READ],
              lvlRangeFrom: 0,
              lvlRangeTo: options.maxLvl,
              createdAt: new Date(startedAt),
              updatedAt: new Date(startedAt),
            },
          ],
  });

  const published: HeroRunResponse[] = [];

  return {
    boundary,
    database,
    access,
    published,
    spots: makeHeroSpotVisits(database),
    reads: makeHeroRunReads(database),
    writes: makeHeroRunWrites(database, {
      publish: (changed) => Effect.sync(() => published.push(changed)),
    }),
  };
};

it("closes a full lap as empty and scores it unless it repeats a recent one", async () => {
  const { access, boundary, writes } = await setup();

  const lap = async (memberId: number) => {
    const started = await boundary.run(writes.start(access(memberId), run));
    await boundary.run(writes.visit(access(memberId), started.id, 1));
    await boundary.run(writes.visit(access(memberId), started.id, 1));

    return boundary.run(writes.visit(access(memberId), started.id, 2));
  };

  expect(await lap(1)).toMatchObject({ outcome: "EMPTY", scored: true });
  minutesLater(9);
  expect(await lap(2)).toMatchObject({ outcome: "EMPTY", scored: false });
  minutesLater(20);
  expect(await lap(2)).toMatchObject({ outcome: "EMPTY", scored: true });
});

it("shares one lap between runners and credits the find reported after the last map", async () => {
  const { access, boundary, reads, writes } = await setup();

  const started = await boundary.run(writes.start(access(1), run));
  const joined = await boundary.run(writes.start(access(2), run));
  expect(joined.id).toBe(started.id);

  await boundary.run(writes.visit(access(1), started.id, 1));
  await boundary.run(writes.visit(access(2), started.id, 2));

  const ranking = () => boundary.run(reads.getRanking(access(1), world));
  expect(await ranking()).toMatchObject({
    from: "2026-11-29T23:00:00.000Z",
    entries: [
      { member: { memberId: 1 }, laps: 1, finds: 0 },
      { member: { memberId: 2 }, laps: 1, finds: 0 },
    ],
  });

  minutesLater(2);
  await boundary.run(writes.finish(access(2), started.id, "FOUND"));
  expect((await ranking()).entries).toMatchObject([
    { member: { memberId: 2 }, laps: 0, finds: 1, points: 1 },
  ]);

  minutesLater(7 * 24 * 60);
  expect((await ranking()).entries).toEqual([]);
  expect(
    (await boundary.run(reads.getRanking(access(1), world, "PREVIOUS")))
      .entries,
  ).toHaveLength(1);
});

it("keeps a run open until its last runner leaves, also by starting another hero", async () => {
  const { access, boundary, published, reads, writes } = await setup();

  const started = await boundary.run(writes.start(access(1), run));
  await boundary.run(writes.start(access(2), run));
  await boundary.run(writes.visit(access(1), started.id, 1));
  expect(
    await boundary.run(writes.finish(access(1), started.id, "INTERRUPTED")),
  ).toMatchObject({ endedAt: null });

  const refused = await boundary.run(
    Effect.flip(writes.visit(access(1), started.id, 2)),
  );

  expect(refused).toMatchObject({ body: { code: "HERO_RUN_NOT_JOINED" } });

  published.length = 0;
  await boundary.run(
    writes.start(access(2), { world, heroName: "Zły Przewodnik" }),
  );
  expect(published).toMatchObject([
    { id: started.id, outcome: "INTERRUPTED" },
    { hero: { name: "Zły Przewodnik" }, endedAt: null },
  ]);

  const [history] = await boundary.run(reads.getHistory(access(1), world));
  expect(history && countVisitedMaps(history)).toBe(1);
  expect(history).toMatchObject({ id: started.id, scored: false });
});

it("starts fresh after an abandoned run with no checked maps", async () => {
  const { access, boundary, reads, writes } = await setup();

  const abandoned = await boundary.run(writes.start(access(1), run));
  minutesLater(14);
  expect(await boundary.run(reads.getHistory(access(2), world))).toEqual([]);
  minutesLater(15);
  expect(await boundary.run(reads.getHistory(access(2), world))).toMatchObject([
    { id: abandoned.id, outcome: "INTERRUPTED" },
  ]);
  expect(
    await boundary.run(reads.getGuildRuns(access(2), world)),
  ).toMatchObject([
    {
      id: abandoned.id,
      outcome: "INTERRUPTED",
      endedAt: abandoned.startedAt,
    },
  ]);

  const next = await boundary.run(writes.start(access(2), run));
  expect(next.id).not.toBe(abandoned.id);
  expect(next.members).toHaveLength(1);
});

const pausePartialRun = async (
  reason: "last runner leaves" | "idle timeout",
) => {
  const fixtures = await setup();
  const { access, boundary, writes } = fixtures;
  const started = await boundary.run(writes.start(access(1), run));
  await boundary.run(writes.visit(access(1), started.id, 1));
  minutesLater(1);

  if (reason === "last runner leaves")
    await boundary.run(writes.finish(access(1), started.id, "INTERRUPTED"));
  else minutesLater(15);

  return { ...fixtures, started };
};

it.each(["last runner leaves", "idle timeout"] as const)(
  "resumes the remaining maps with a different runner after %s",
  async (interruption) => {
    const { access, boundary, reads, writes, started } =
      await pausePartialRun(interruption);

    minutesLater(25 * 60);
    expect(
      await boundary.run(reads.getGuildRuns(access(2), world)),
    ).toMatchObject([
      {
        id: started.id,
        outcome: "INTERRUPTED",
        maps: [{ visitedById: 1 }, { visitedAt: null }],
      },
    ]);

    const resumed = await boundary.run(writes.start(access(2), run));
    expect(resumed).toMatchObject({
      id: started.id,
      endedAt: null,
      outcome: null,
      members: [
        { member: { memberId: 1 }, leftAt: expect.any(String) },
        { member: { memberId: 2 }, leftAt: null },
      ],
    });
    expect(await boundary.run(reads.getHistory(access(2), world))).toEqual([]);

    const completed = await boundary.run(
      writes.visit(access(2), resumed.id, 2),
    );

    expect(completed).toMatchObject({
      outcome: "EMPTY",
      maps: [
        { mapId: 1, visitedById: 1, visitedAt: started.startedAt },
        { mapId: 2, visitedById: 2 },
      ],
    });
  },
);

it("includes a freshly completed search even after 50 newer starts during its pause", async () => {
  const { access, boundary, database, reads, writes, started } =
    await pausePartialRun("last runner leaves");

  minutesLater(2);
  const at = new Date();
  await boundary.run(
    database.insert(heroRunTable).values(
      Array.from({ length: 50 }, () => ({
        guildId: "a",
        world,
        heroName: "Zły Przewodnik",
        heroKey: getHeroSightingKey("Zły Przewodnik"),
        heroLvl: 200,
        maps: [{ mapId: 3, name: "Mapa 3" }],
        startedAt: at,
        lastActivityAt: at,
        endedAt: at,
        outcome: "EMPTY" as const,
        updatedAt: at,
      })),
    ),
  );

  minutesLater(3);
  const resumed = await boundary.run(writes.start(access(2), run));
  expect(resumed.id).toBe(started.id);
  const completed = await boundary.run(writes.visit(access(2), resumed.id, 2));
  const history = await boundary.run(reads.getHistory(access(1), world));
  expect(history).toHaveLength(50);
  expect(history[0]?.id).toBe(completed.id);
});

it("keeps both runners on the same lap when they resume together", async () => {
  const { access, boundary, writes, reads, started } =
    await pausePartialRun("last runner leaves");

  minutesLater(2);

  const resumed = await Promise.all(
    [1, 2].map((id) => boundary.run(writes.start(access(id), run))),
  );

  expect(resumed.map((result) => result.id)).toEqual([started.id, started.id]);
  expect(
    await boundary.run(reads.getGuildRuns(access(1), world)),
  ).toMatchObject([
    {
      id: started.id,
      members: [
        { member: { memberId: 1 }, leftAt: null },
        { member: { memberId: 2 }, leftAt: null },
      ],
      maps: [{ visitedById: 1 }, { visitedAt: null }],
    },
  ]);
});

it("starts from zero after a kill ends a paused search", async () => {
  const { access, boundary, database, reads, writes, started } =
    await pausePartialRun("last runner leaves");

  minutesLater(2);
  await boundary.run(
    closeKilledHeroRun(database, {
      ...run,
      guildId: "a",
      killedAt: new Date(),
    }),
  );
  expect(
    await boundary.run(reads.getGuildRuns(access(2), world)),
  ).toMatchObject([{ id: started.id, outcome: "KILLED" }]);
  const next = await boundary.run(writes.start(access(2), run));
  expect(next.id).not.toBe(started.id);
  expect(countVisitedMaps(next)).toBe(0);
});

const setHeroTimer = async ({
  boundary,
  database,
}: Awaited<ReturnType<typeof setup>>) => {
  minutesLater(2);
  await boundary.run(
    database.insert(timerTable).values({
      guildId: "a",
      world,
      timerKey: buildTimerKey(1, run.heroName),
      npcId: 1,
      npc: { id: 1, name: run.heroName, lvl: 25, type: "HERO" },
      createdById: 1,
      minSpawnTime: new Date(startedAt + 180_000),
      maxSpawnTime: new Date(startedAt + 240_000),
      latestRespBaseSeconds: 60,
      latestRespawnRandomness: 10,
      createdAt: new Date(),
      updatedAt: new Date(),
    }),
  );
};

it("keeps a reset search off the board after its timer expires or is deleted", async () => {
  const fixtures = await setup();
  const { access, boundary, database, reads, writes } = fixtures;
  const runner = access(1);
  const teammate = access(2);
  const timerKey = buildTimerKey(1, run.heroName);

  const ports = {
    invalidateList: () => Effect.void,
    publish: () => Effect.void,
  };

  await setHeroTimer(fixtures);
  minutesLater(3);
  const started = await boundary.run(writes.start(runner, run));
  await boundary.run(writes.visit(runner, started.id, 1));
  minutesLater(4);
  await boundary.run(
    makeResetTimer(database, {
      ...ports,
      withLock: (_key, operation) => operation,
    })(teammate, timerKey, { world }),
  );

  minutesLater(6);
  const board = () => boundary.run(reads.getGuildRuns(teammate, world));
  expect(await board()).toEqual([]);
  await boundary.run(
    makeDeleteTimer(database, ports)(teammate, timerKey, world),
  );
  expect(await board()).toEqual([]);

  const next = await boundary.run(writes.start(teammate, run));
  expect(next.id).not.toBe(started.id);
  expect(countVisitedMaps(next)).toBe(0);
  expect(await board()).toMatchObject([{ id: next.id }]);
});

it.each(["map visit", "late find"] as const)(
  "rejects a %s from the previous respawn without changing its progress",
  async (report) => {
    const fixtures = await setup();
    const { access, boundary, reads, writes } = fixtures;
    const runner = access(1);
    const started = await boundary.run(writes.start(runner, run));

    if (report === "late find") {
      await boundary.run(writes.visit(runner, started.id, 1));
      await boundary.run(writes.visit(runner, started.id, 2));
    }

    await setHeroTimer(fixtures);
    minutesLater(3);

    const rejected = await boundary.run(
      Effect.flip(
        report === "map visit"
          ? writes.visit(runner, started.id, 1)
          : writes.finish(runner, started.id, "FOUND"),
      ),
    );

    expect(rejected).toMatchObject({ body: { code: "HERO_RUN_ENDED" } });

    const next = await boundary.run(writes.start(access(2), run));
    expect(next.id).not.toBe(started.id);
    expect(countVisitedMaps(next)).toBe(0);
    const [previous] = await boundary.run(reads.getHistory(runner, world));
    expect(previous).toMatchObject({
      id: started.id,
      outcome: report === "map visit" ? "INTERRUPTED" : "EMPTY",
      foundById: null,
    });
  },
);

it("resets on a new timer and never resurfaces an older pause after the latest run ages out", async () => {
  const fixtures = await pausePartialRun("last runner leaves");
  const { access, boundary, reads, writes, started } = fixtures;
  await setHeroTimer(fixtures);

  minutesLater(3);
  const next = await boundary.run(writes.start(access(2), run));
  expect(next.id).not.toBe(started.id);
  expect(countVisitedMaps(next)).toBe(0);

  await boundary.run(writes.finish(access(2), next.id, "FOUND"));
  minutesLater(25 * 60);
  expect(await boundary.run(reads.getGuildRuns(access(1), world))).toEqual([]);
  expect(await boundary.run(reads.getHistory(access(1), world))).toMatchObject([
    { id: next.id, outcome: "FOUND" },
    { id: started.id, outcome: "INTERRUPTED" },
  ]);
});

it("ends the run when the hero is killed", async () => {
  const { access, boundary, database, reads, writes } = await setup();

  await boundary.run(writes.start(access(1), run));

  const kill = { world, heroName: run.heroName, killedAt: new Date() };

  expect(
    await boundary.run(closeKilledHeroRun(database, { ...kill, guildId: "b" })),
  ).toEqual([]);
  await boundary.run(closeKilledHeroRun(database, { ...kill, guildId: "a" }));
  expect(
    await boundary.run(reads.getGuildRuns(access(1), world)),
  ).toMatchObject([{ outcome: "KILLED", scored: false }]);
});

it("hides runs and points of heroes above the reader's level and of other Organizations", async () => {
  const { access, boundary, reads, writes } = await setup();

  const hidden = await boundary.run(
    writes.start(access(1), { world, heroName: "Zły Przewodnik" }),
  );

  await boundary.run(writes.visit(access(1), hidden.id, 3));

  const reader = access(2, { maxLvl: 100 });

  expect(await boundary.run(reads.getGuildRuns(reader, world))).toEqual([]);
  expect(await boundary.run(reads.getHistory(reader, world))).toEqual([]);
  expect((await boundary.run(reads.getRanking(reader, world))).entries).toEqual(
    [],
  );

  const denied = await boundary.run(
    Effect.flip(writes.start(reader, { world, heroName: "Zły Przewodnik" })),
  );

  expect(denied).toMatchObject({
    body: { code: "HERO_SIGHTING_LEVEL_NOT_VISIBLE" },
  });

  const foreign = await boundary.run(
    Effect.flip(writes.finish(access(1, { guildId: "b" }), hidden.id, "FOUND")),
  );

  expect(foreign).toMatchObject({ code: "HERO_RUN_NOT_FOUND" });
});

const character = { accountId: "1", characterId: "2" };

const setupSpots = async () => {
  const fixtures = await setup();
  const { database, boundary } = fixtures;
  await boundary.run(
    database.insert(userCharactersLootlogSettingsTable).values(
      [1, 2].map((id) => ({
        ...character,
        userId: `discord-${id}`,
        catchingGuildIds: ["a"],
        updatedAt: new Date(startedAt),
      })),
    ),
  );

  return fixtures;
};

const detection = { ...character, mapIds: [1, 2] };

it("accepts one or two distinct map IDs for automatic searches", () => {
  const valid = Schema.is(StartHeroRunRequest);

  expect(valid({ ...run, detection })).toBe(true);

  expect(valid({ ...run, detection: { ...character, mapIds: [2] } })).toBe(
    true,
  );

  for (const mapIds of [[], [1, 1], [1, 2, 3]])
    expect(valid({ ...run, detection: { ...character, mapIds } })).toBe(false);
});

it("rejects single maps, unlisted characters and unrelated maps without opening a search", async () => {
  const { access, boundary, reads, writes, published } = await setupSpots();

  const rejected = (input: typeof detection) =>
    boundary.run(
      Effect.flip(writes.start(access(1), { ...run, detection: input })),
    );

  expect(await rejected({ ...character, mapIds: [1] })).toMatchObject({
    body: { code: "HERO_RUN_TWO_MAPS_REQUIRED" },
  });
  expect(await rejected({ ...detection, characterId: "3" })).toMatchObject({
    body: { code: "NOT_ON_CATCHING_WHITELIST" },
  });
  expect(await rejected({ ...detection, mapIds: [1, 3] })).toMatchObject({
    body: { code: "HERO_RUN_OTHER_MAP" },
  });
  expect(await boundary.run(reads.getGuildRuns(access(2), world))).toEqual([]);
  expect(published).toEqual([]);
});

it("shows the runner and both maps to the team while the remaining route stays open", async () => {
  const { access, boundary, database, writes, reads } = await setupSpots();
  await boundary.run(
    database.insert(worldMapTable).values(spawnMap(4, run.heroName, 25)),
  );

  const started = await boundary.run(
    writes.start(access(1), { ...run, detection }),
  );

  expect(
    await boundary.run(reads.getGuildRuns(access(2), world)),
  ).toMatchObject([
    {
      id: started.id,
      endedAt: null,
      members: [{ member: { memberId: 1 }, leftAt: null }],
      maps: [
        { mapId: 1, visitedById: 1 },
        { mapId: 2, visitedById: 1 },
        { mapId: 4, visitedById: null },
      ],
    },
  ]);
  minutesLater(1);
  expect(
    await boundary.run(writes.start(access(2), { ...run, detection })),
  ).toEqual(started);

  const [first, second] = await Promise.all(
    [1, 2].map((id) =>
      boundary.run(
        writes.start(access(id), {
          ...run,
          detection: { ...character, mapIds: [4] },
        }),
      ),
    ),
  );

  expect(first).toMatchObject({
    id: started.id,
    outcome: "EMPTY",
    scored: true,
  });
  expect(second).toEqual(first);
});

it("leaves other worlds alone and keeps duplicate reports from reviving a paused search", async () => {
  const { access, boundary, database, writes, reads } = await setupSpots();
  await boundary.run(
    database.insert(worldMapTable).values(spawnMap(4, run.heroName, 25)),
  );

  const otherWorld = await boundary.run(
    writes.start(access(1), { ...run, world: "zorza" }),
  );

  const started = await boundary.run(
    writes.start(access(1), { ...run, detection }),
  );

  expect(await boundary.run(reads.getGuildRuns(access(2), "zorza"))).toEqual([
    otherWorld,
  ]);

  const paused = await boundary.run(
    writes.finish(access(1), started.id, "INTERRUPTED"),
  );

  const otherHero = await boundary.run(
    writes.start(access(2), { world, heroName: "Zły Przewodnik" }),
  );

  minutesLater(1);
  expect(
    await boundary.run(writes.start(access(2), { ...run, detection })),
  ).toEqual(paused);
  expect(
    await boundary.run(reads.getGuildRuns(access(2), world)),
  ).toContainEqual(otherHero);
});

it("completes both detected maps without requiring maps that have no coordinates and ignores retries", async () => {
  const { access, boundary, database, writes, published, reads } =
    await setupSpots();

  await boundary.run(
    database.insert(worldMapTable).values(spawnMap(4, run.heroName, 25, [])),
  );

  const detect = () =>
    boundary.run(writes.start(access(1), { ...run, detection }));

  const first = await detect();

  expect(published).toMatchObject([
    {
      outcome: "EMPTY",
      scored: true,
      maps: [
        { mapId: 1, visitedById: 1 },
        { mapId: 2, visitedById: 1 },
      ],
    },
  ]);
  minutesLater(1);
  expect(await detect()).toEqual(first);
  expect(await boundary.run(reads.getHistory(access(2), world))).toHaveLength(
    1,
  );
});

it.each([[2], [1, 2]].map((mapIds) => ({ mapIds })))(
  "resumes a partial search with the final map and preserves the first checker (%o)",
  async ({ mapIds }) => {
    const { access, boundary, writes, reads } = await setupSpots();
    const started = await boundary.run(writes.start(access(1), run));
    await boundary.run(writes.visit(access(1), started.id, 1));
    await boundary.run(writes.finish(access(1), started.id, "INTERRUPTED"));
    minutesLater(1);

    const resumed = await boundary.run(
      writes.start(access(2), { ...run, detection: { ...character, mapIds } }),
    );

    expect(resumed).toMatchObject({
      id: started.id,
      outcome: "EMPTY",
      maps: [
        { mapId: 1, visitedById: 1 },
        { mapId: 2, visitedById: 2 },
      ],
    });
    expect(
      (await boundary.run(reads.getRanking(access(1), world))).entries,
    ).toMatchObject([
      { member: { memberId: 1 }, laps: 1 },
      { member: { memberId: 2 }, laps: 1 },
    ]);
  },
);

it("keeps the most recent observer per confirmed spawn without joining a run", async () => {
  const { access, boundary, spots, reads } = await setupSpots();
  const spot = { heroName: run.heroName, x: 1, y: 1 };

  const report = {
    ...character,
    world,
    mapId: 1,
    spots: [
      spot,
      spot,
      { ...spot, x: 2 },
      { ...spot, heroName: "Zły Przewodnik" },
    ],
  };

  expect(
    await boundary.run(
      Effect.flip(
        spots.reportSpotVisits(access(1), { ...report, characterId: "3" }),
      ),
    ),
  ).toMatchObject({ body: { code: "NOT_ON_CATCHING_WHITELIST" } });
  await boundary.run(spots.reportSpotVisits(access(1), report));
  await boundary.run(
    spots.reportSpotVisits(access(1), { ...report, mapId: 2 }),
  );
  minutesLater(1);
  await boundary.run(spots.reportSpotVisits(access(2), report));
  expect(await boundary.run(spots.getSpotVisits(access(1), run))).toMatchObject(
    [
      {
        mapId: 1,
        mapName: "Mapa 1",
        heroName: run.heroName,
        heroLvl: 25,
        x: 1,
        y: 1,
        member: { displayName: "Runner 2" },
        visitedAt: "2026-12-02T12:01:00.000Z",
      },
      {
        mapId: 2,
        member: { displayName: "Runner 1" },
        visitedAt: "2026-12-02T12:00:00.000Z",
      },
    ],
  );
  expect(await boundary.run(reads.getGuildRuns(access(2), world))).toEqual([]);
  expect(
    await boundary.run(spots.getSpotVisits(access(2), { world: "zorza" })),
  ).toEqual([]);
  expect(
    await boundary.run(
      spots.getSpotVisits(access(2, { guildId: "b" }), { world }),
    ),
  ).toEqual([]);
});

it("keeps passive sightings behind both precise location and hero visibility", async () => {
  const { access, boundary, spots } = await setupSpots();

  const report = {
    ...character,
    world,
    mapId: 3,
    spots: [{ heroName: "Zły Przewodnik", x: 1, y: 1 }],
  };

  const limited = access(2, { maxLvl: 100 });

  const reader = {
    ...limited,
    accessPolicy: createAccessPolicy({
      capabilities: [
        Capability.LOOTLOG_HERO_SIGHTINGS_READ,
        Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
        Capability.LOOTLOG_ONLINE_PLAYERS_READ,
        Capability.LOOTLOG_PRESENCE_LOCATION_READ,
      ],
    }),
  };

  await boundary.run(spots.reportSpotVisits(reader, report));
  expect(await boundary.run(spots.getSpotVisits(access(1), { world }))).toEqual(
    [],
  );
  await boundary.run(spots.reportSpotVisits(access(1), report));
  expect(
    await boundary.run(spots.getSpotVisits(access(1), { world })),
  ).toHaveLength(1);
  expect(await boundary.run(spots.getSpotVisits(reader, { world }))).toEqual(
    [],
  );

  const withoutLocation = {
    ...access(2),
    accessPolicy: createAccessPolicy({
      capabilities: [
        Capability.LOOTLOG_ONLINE_PLAYERS_READ,
        Capability.LOOTLOG_HERO_SIGHTINGS_READ,
      ],
    }),
  };

  expect(
    await boundary.run(
      Effect.flip(spots.getSpotVisits(withoutLocation, { world })),
    ),
  ).toMatchObject({ body: { code: "INSUFFICIENT_PERMISSIONS" } });
});
