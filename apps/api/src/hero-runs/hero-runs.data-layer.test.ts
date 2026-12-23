import { afterEach, beforeEach, expect, it, setSystemTime } from "bun:test";
import { Effect } from "effect";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { countVisitedMaps } from "@lootlog/domain/hero-runs";
import { Capability } from "@lootlog/schema/permissions";
import type { HeroRunResponse } from "#src/contracts/hero-runs/schemas";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import type { HeroSightingsGuildAccess } from "#src/hero-sightings/hero-sightings-data";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../test/organization-fixtures.js";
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

const spawnMap = (mapId: number, name: string, lvl: number) => ({
  mapId,
  data: {
    mapId,
    name: `Mapa ${mapId}`,
    file: "map.png",
    width: 32,
    height: 32,
    gateways: [],
    spawns: [{ name, lvl, kind: "HERO" as const, pos: [[1, 1]] }],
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

it("treats an abandoned run as interrupted and lets the next one start fresh", async () => {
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
