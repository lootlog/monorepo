import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  setSystemTime,
} from "bun:test";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../test/organization-fixtures.js";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { timerTable } from "#src/database/drizzle/timer.schema";
import { TIMER_TYPES } from "@lootlog/domain/npc-identity";
import type { Role } from "./timers.types.js";
import { makeTimerSearch } from "./timer-search.data-layer.js";
import type { TimersGuildAccess } from "./timers-data.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const guild = createGuildFixture({ id: "organization" });

const role = (
  permissions: Capability[],
  lvlRangeFrom = 0,
  lvlRangeTo = 500,
): Role => ({
  id: `role-${permissions.join("-")}-${lvlRangeFrom}-${lvlRangeTo}`,
  guildId: guild.id,
  name: "Role",
  permissions,
  lvlRangeFrom,
  lvlRangeTo,
  color: null,
  position: 0,
  createdAt: fixedNow,
  updatedAt: fixedNow,
});

const accessWith = (roles: Role[]): TimersGuildAccess => ({
  guild,
  userId: "user",
  discordId: "discord",
  roles,
  accessPolicy: createAccessPolicy({
    capabilities: roles.flatMap((entry) => entry.permissions),
  }),
});

const timer = (
  guildId: string,
  world: string,
  npcId: number,
  npc: {
    readonly name: string;
    readonly lvl: number;
    readonly type: string;
    readonly location?: string;
    readonly templateId?: number;
    readonly margonemType?: number;
  },
  deletedAt: Date | null = null,
) => ({
  guildId,
  world,
  npcId,
  timerKey: `${npcId}:${npc.name}`,
  createdById: 1,
  npc: { id: npcId, margonemType: 1, ...npc },
  minSpawnTime: fixedNow,
  maxSpawnTime: new Date(fixedNow.getTime() + 60_000),
  latestRespBaseSeconds: 3600,
  latestRespawnRandomness: 10,
  deletedAt,
  updatedAt: fixedNow,
});

describe("timer NPC search", () => {
  let boundary: Awaited<ReturnType<typeof createDatabaseBoundary>>;

  const search = (
    roles: Role[],
    query: Parameters<ReturnType<typeof makeTimerSearch>>[1],
  ) =>
    boundary.run(makeTimerSearch(boundary.database)(accessWith(roles), query));

  beforeAll(async () => {
    boundary = await createDatabaseBoundary();
    await boundary.run(
      boundary.database
        .insert(guildTable)
        .values([guild, createGuildFixture({ id: "other-organization" })]),
    );
    await boundary.run(
      boundary.database
        .insert(memberTable)
        .values(createMemberFixture({ guildId: guild.id })),
    );
    await boundary.run(
      boundary.database.insert(timerTable).values([
        timer(guild.id, "world-a", 100, {
          name: "Kic hero",
          lvl: 300,
          type: "HERO",
          location: "Hidden cave",
          templateId: 900,
        }),
        timer(guild.id, "world-a", 200, {
          name: "Kic elite",
          lvl: 50,
          type: "ELITE2",
          templateId: 901,
        }),
        timer(guild.id, "world-a", 250, {
          name: "Kic without template",
          lvl: 50,
          type: "ELITE2",
        }),
        timer(guild.id, "world-b", 300, {
          name: "Kic elite",
          lvl: 50,
          type: "ELITE2",
          templateId: 901,
        }),
        timer(guild.id, "world-b", 400, {
          name: "Kic manual",
          lvl: 50,
          type: "ELITE2",
          margonemType: TIMER_TYPES.CUSTOM_MANUAL,
        }),
        timer(
          guild.id,
          "world-a",
          600,
          { name: "Kic deleted", lvl: 50, type: "ELITE2", templateId: 901 },
          fixedNow,
        ),
        timer("other-organization", "world-a", 500, {
          name: "Kic elite",
          lvl: 50,
          type: "ELITE2",
          templateId: 901,
        }),
      ]),
    );
  });

  afterAll(async () => {
    await boundary.dispose();
  });

  it("hides timers outside the caller's NPC type capability and level range without consuming the limit", async () => {
    const baseReader = [role([Capability.LOOTLOG_TIMERS_READ], 0, 100)];

    const results = await search(baseReader, {
      world: "world-a",
      search: "kic",
      limit: 1,
    });

    expect(results).toEqual([
      expect.objectContaining({ npcId: 200, templateId: 901 }),
    ]);

    const outOfRange = await search(
      [
        role(
          [
            Capability.LOOTLOG_TIMERS_READ,
            Capability.LOOTLOG_TIMERS_HEROES_READ,
          ],
          0,
          100,
        ),
      ],
      { templateIds: [900] },
    );

    expect(outOfRange).toEqual([]);
  });

  it("keeps reading past a full batch of hidden timers to fill the limit", async () => {
    await boundary.run(
      boundary.database.insert(timerTable).values([
        ...Array.from({ length: 100 }, (_, index) =>
          timer(guild.id, "world-c", 1000 + index, {
            name: "Ogr hero",
            lvl: 300,
            type: "HERO",
          }),
        ),
        timer(guild.id, "world-c", 2000, {
          name: "Ogr elite",
          lvl: 50,
          type: "ELITE2",
        }),
      ]),
    );

    const results = await search(
      [role([Capability.LOOTLOG_TIMERS_READ], 0, 100)],
      { world: "world-c", search: "ogr", limit: 1 },
    );

    expect(results.map(({ npcId }) => npcId)).toEqual([2000]);
  });

  it("returns a hero's identity, location and respawn data to an authorized caller", async () => {
    const results = await search(
      [
        role([
          Capability.LOOTLOG_TIMERS_READ,
          Capability.LOOTLOG_TIMERS_HEROES_READ,
        ]),
      ],
      { world: "world-a", search: "kic", limit: 1 },
    );

    expect(results).toEqual([
      expect.objectContaining({
        npcId: 100,
        templateId: 900,
        world: "world-a",
        location: "Hidden cave",
        latestRespBaseSeconds: 3600,
      }),
    ]);
  });

  it("keeps a deleted titan available to manual timer suggestions only within its visibility scope", async () => {
    const titan = { name: "Renegat Baulus", lvl: 300, type: "TITAN" };
    await boundary.run(
      boundary.database.insert(timerTable).values([
        timer(guild.id, "rewir", 701, titan, fixedNow),
        timer(guild.id, "other", 702, titan, fixedNow),
        timer("other-organization", "rewir", 703, titan, fixedNow),
        timer(guild.id, "rewir", 704, {
          ...titan,
          margonemType: TIMER_TYPES.CUSTOM_MANUAL,
        }),
      ]),
    );

    const reader = [
      role([
        Capability.LOOTLOG_TIMERS_READ,
        Capability.LOOTLOG_TIMERS_TITANS_READ,
      ]),
    ];

    const query = { world: "rewir", search: "reneg", includeDeleted: true };

    expect(await search(reader, query)).toEqual([
      expect.objectContaining({ npcId: 701, latestRespBaseSeconds: 3600 }),
    ]);
    expect(
      await search([role([Capability.LOOTLOG_TIMERS_READ])], query),
    ).toEqual([]);
  });

  it("searches every Organization world by identity without manual, deleted or foreign timers", async () => {
    const admin = [role([Capability.ADMIN])];

    const byTemplate = await search(admin, { templateIds: [901] });

    expect(byTemplate.map(({ world, npcId }) => [world, npcId])).toEqual([
      ["world-a", 200],
      ["world-b", 300],
    ]);

    const byName = await search(admin, { search: "kic", limit: 50 });

    expect(byName.map(({ npcId }) => npcId)).toEqual([100, 200, 250, 300]);

    expect(await search(admin, { search: "k%c" })).toEqual([]);
    expect(await search(admin, { search: "k_c" })).toEqual([]);

    const byRuntimeId = await search(admin, {
      world: "world-b",
      npcIds: [200, 300],
    });

    expect(byRuntimeId.map(({ npcId }) => npcId)).toEqual([300]);
  });
});
