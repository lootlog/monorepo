import { makeEventCatalogMutations } from "../catalog/event-catalog-mutations.js";
import { makeEventAssignmentExpiry } from "../monitoring/event-assignment-expiry.js";
import { it, expect, afterEach, beforeEach, setSystemTime } from "bun:test";
import { Effect } from "effect";
import { eq, isNull } from "drizzle-orm";
import {
  ResourceConflictError,
  InvalidRequestError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../../test/organization-fixtures.js";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import {
  eventTable,
  eventHeroNpcTable,
  eventMapTable,
  eventMapAssignmentHistoryTable,
  eventMapToMemberTable,
  eventWindowTable,
  eventMapCoverageGapTable,
  eventPresenceLogTable,
} from "#src/database/drizzle/event.schema";
import { makeEventRespawnCommands } from "../respawn/event-respawn-commands.js";
import { makeEventMapAssignments } from "./event-map-assignments.js";

const instant = Date.UTC(2026, 11, 21, 11);

beforeEach(() => setSystemTime(instant));

afterEach(() => setSystemTime());

const guild = { id: "guild-1" };

const redis = {
  invalidateScopes: () => Effect.void,
};

const publisher = { publish: () => Effect.void };

const timers = {
  getEventRespawnTimer: () => Effect.die("Unexpected shared timer read"),
  openEventRespawnTimer: () => Effect.die("Unexpected shared timer edit"),
  closeEventRespawnTimer: () => Effect.die("Unexpected shared timer deletion"),
  hasEventRespawnTimers: () => Effect.die("Unexpected scan"),
  getTimersForEventHeroFilters: () => Effect.die("Unexpected search"),
};

const prepare = async ({
  run,
  database: db,
}: Awaited<ReturnType<typeof createDatabaseBoundary>>) => {
  const updatedAt = new Date(instant);
  await run(db.insert(guildTable).values(createGuildFixture()));
  await run(
    db
      .insert(memberTable)
      .values(
        [1, 2, 3].map((id) => createMemberFixture({ id, userId: String(id) })),
      ),
  );
  await run(
    db.insert(eventTable).values({
      id: "e",
      guildId: guild.id,
      name: "Event",
      world: "Aldous",
      updatedAt,
      mapAssignmentCap: 1,
    }),
  );
  await run(
    db
      .insert(eventHeroNpcTable)
      .values(["a", "b"].map((id) => ({ id, eventId: "e", npcName: id }))),
  );
  await run(
    db.insert(eventMapTable).values(
      ["a", "b"].map((id, i) => ({
        id,
        heroNpcId: id,
        mapId: i + 10,
        mapName: id,
        updatedAt,
      })),
    ),
  );

  const windows = makeEventRespawnCommands(db, redis, timers, publisher, {
    record: () => Effect.die("Unexpected settlement"),
  });

  const assignments = makeEventMapAssignments(db, redis, timers, publisher);

  const bounds = {
    minSpawnTime: new Date(instant - 60000).toISOString(),
    maxSpawnTime: new Date(instant + 3600000).toISOString(),
    isFirst: true,
  };

  return { windows, assignments, bounds };
};

it("opens all selected targets together, rejects partial changes and leaves shared timers alone on reset", async () => {
  const boundary = await createDatabaseBoundary();
  const { database: db, run } = boundary;

  try {
    const { windows, bounds } = await prepare(boundary);
    const batch = { ...bounds, additionalHeroIds: ["b"] };
    await expect(
      run(windows.open(guild, "e", "a", batch, 1, (hero) => hero.id === "a")),
    ).rejects.toBeInstanceOf(ResourceNotFoundError);
    expect(await run(db.select().from(eventWindowTable))).toHaveLength(0);
    await run(windows.open(guild, "e", "a", batch, 1, () => true));

    const [first] = await run(
      db
        .select()
        .from(eventWindowTable)
        .where(eq(eventWindowTable.heroNpcId, "a")),
    );

    if (!first) throw new Error("Missing first window");
    const reset = { windowId: first.id, reason: "Maintenance" };
    setSystemTime(instant + 30000);
    await run(windows.reset(guild, "e", "a", reset, 2));
    setSystemTime(instant + 45000);
    await expect(
      run(windows.open(guild, "e", "a", batch, 1, () => true)),
    ).rejects.toBeInstanceOf(InvalidRequestError);
    await run(windows.open(guild, "e", "a", bounds, 1, () => true));
    await expect(
      run(windows.reset(guild, "e", "a", reset, 2)),
    ).rejects.toBeInstanceOf(InvalidRequestError);
    const rows = await run(db.select().from(eventWindowTable));
    expect(rows.filter((w) => w.closedAt === null)).toHaveLength(2);
    expect(rows.find((w) => w.id === first.id)).toMatchObject({
      outcome: "CANCELLED",
      resolvedBy: 2,
      reason: "Maintenance",
    });
    await run(
      db.insert(eventWindowTable).values({
        id: "review",
        heroNpcId: "a",
        actorMemberId: 1,
        openedAt: new Date(instant - 300000),
        minSpawnTime: new Date(instant - 120000),
        maxSpawnTime: new Date(instant - 90000),
        outcome: "REVIEW",
      }),
    );
    await run(
      windows.reset(
        guild,
        "e",
        "a",
        { windowId: "review", reason: "Duplicate" },
        2,
      ),
    );

    const gaps = await run(
      db
        .select()
        .from(eventMapCoverageGapTable)
        .orderBy(
          eventMapCoverageGapTable.heroNpcId,
          eventMapCoverageGapTable.startedAt,
        ),
    );

    expect(gaps).toMatchObject([
      {
        heroNpcId: "a",
        startedAt: new Date(instant),
        endedAt: new Date(instant + 30000),
        durationSeconds: 30,
      },
      { heroNpcId: "a", startedAt: new Date(instant + 45000), endedAt: null },
      { heroNpcId: "b", startedAt: new Date(instant), endedAt: null },
    ]);
  } finally {
    await boundary.dispose();
  }
});

it("transfers one occupied slot at one timestamp and clears only the selected target", async () => {
  const boundary = await createDatabaseBoundary();
  const { database: db, run } = boundary;

  try {
    const { windows, bounds, assignments } = await prepare(boundary);
    await run(
      windows.open(
        guild,
        "e",
        "a",
        { ...bounds, additionalHeroIds: ["b"] },
        1,
        () => true,
      ),
    );
    await run(assignments.assignMember(guild, "e", "a", 1));
    await run(assignments.assignMember(guild, "e", "b", 3));
    await expect(
      run(assignments.assignMember(guild, "e", "a", 2)),
    ).rejects.toBeInstanceOf(InvalidRequestError);
    await run(
      assignments.relief(guild.id, "e", "a", 1, "request", { toMemberId: 2 }),
    );

    const [request] = await run(
      db
        .select()
        .from(eventMapToMemberTable)
        .where(eq(eventMapToMemberTable.A, "a")),
    );

    if (!request?.reliefId) throw new Error("Missing request");
    const data = { requestId: request.reliefId };
    await expect(
      run(assignments.relief(guild.id, "e", "a", 3, "accept", data)),
    ).rejects.toBeInstanceOf(InvalidRequestError);
    await run(assignments.relief(guild.id, "e", "a", 2, "accept", data));
    await expect(
      run(assignments.relief(guild.id, "e", "a", 2, "accept", data)),
    ).rejects.toBeInstanceOf(InvalidRequestError);

    const history = await run(
      db
        .select()
        .from(eventMapAssignmentHistoryTable)
        .where(eq(eventMapAssignmentHistoryTable.mapId, "a")),
    );

    expect(history).toHaveLength(2);
    expect(history.find((h) => h.memberId === 1)?.unassignedAt).toEqual(
      history.find((h) => h.memberId === 2)?.assignedAt,
    );
    await run(assignments.clear(guild.id, "e", "a"));
    await run(assignments.clear(guild.id, "e", "a"));
    expect(
      await run(
        db.select({ map: eventMapToMemberTable.A }).from(eventMapToMemberTable),
      ),
    ).toEqual([{ map: "b" }]);
  } finally {
    await boundary.dispose();
  }
});

it("keeps coverage gaps in step with who is on the map after each assignment change", async () => {
  const boundary = await createDatabaseBoundary();
  const { database: db, run } = boundary;

  try {
    const { windows, bounds, assignments } = await prepare(boundary);
    await run(db.update(eventTable).set({ mapAssignmentCap: 0 }));
    await run(windows.open(guild, "e", "a", bounds, 1, () => true));
    await run(
      db.insert(eventPresenceLogTable).values({
        id: "present",
        mapId: "a",
        memberId: 1,
        isAfk: false,
        eligible: true,
        startedAt: new Date(instant),
      }),
    );

    const openGaps = async () =>
      (
        await run(
          db
            .select({ type: eventMapCoverageGapTable.gapType })
            .from(eventMapCoverageGapTable)
            .where(isNull(eventMapCoverageGapTable.endedAt)),
        )
      ).map(({ type }) => type);

    const handOver = async (from: number, to: number) => {
      await run(assignments.relief(guild.id, "e", "a", from, "request", {}));

      const [request] = await run(
        db
          .select({ id: eventMapToMemberTable.reliefId })
          .from(eventMapToMemberTable)
          .where(eq(eventMapToMemberTable.B, from)),
      );

      if (!request?.id) throw new Error("Missing request");
      await run(
        assignments.relief(guild.id, "e", "a", to, "accept", {
          requestId: request.id,
        }),
      );
    };

    expect(await openGaps()).toEqual(["UNASSIGNED"]);
    await run(assignments.assignMember(guild, "e", "a", 2));
    expect(await openGaps()).toEqual(["UNCOVERED"]);
    await run(assignments.assignMember(guild, "e", "a", 1));
    expect(await openGaps()).toEqual([]);
    await handOver(1, 3);
    expect(await openGaps()).toEqual(["UNCOVERED"]);
    await handOver(3, 1);
    expect(await openGaps()).toEqual([]);
    await run(assignments.unassignMember(guild, "e", "a", 1));
    expect(await openGaps()).toEqual(["UNCOVERED"]);
    await run(assignments.unassignMember(guild, "e", "a", 2));
    expect(await openGaps()).toEqual(["UNASSIGNED"]);
  } finally {
    await boundary.dispose();
  }
});

it("expires only the configured target at maximum and keeps a later unscored sign-up across retries", async () => {
  const boundary = await createDatabaseBoundary();
  const { database: db, run } = boundary;

  try {
    const { windows, assignments, bounds } = await prepare(boundary);
    await run(
      db
        .update(eventHeroNpcTable)
        .set({ expiryPolicy: "RESTART", settlementPolicy: "KILL" })
        .where(eq(eventHeroNpcTable.id, "a")),
    );
    await run(
      windows.open(
        guild,
        "e",
        "a",
        { ...bounds, additionalHeroIds: ["b"] },
        1,
        () => true,
      ),
    );

    const [window] = await run(
      db
        .select()
        .from(eventWindowTable)
        .where(eq(eventWindowTable.heroNpcId, "a")),
    );

    if (!window) throw new Error("Missing window");
    await run(assignments.assignMember(guild, "e", "a", 1));
    await run(assignments.assignMember(guild, "e", "b", 2));

    const expire = makeEventAssignmentExpiry(
      db,
      { emit: () => Effect.void },
      { invalidateEvent: () => Effect.void },
    );

    await run(expire());
    expect(await run(db.select().from(eventMapToMemberTable))).toHaveLength(2);
    setSystemTime(Date.parse(bounds.maxSpawnTime) + 1000);
    await run(expire());
    await expect(
      run(
        windows.close(
          guild,
          "e",
          "a",
          {
            windowId: window.id,
            effortOnly: true,
            reason: "Unconfirmed",
            createNewWindow: false,
          },
          1,
        ),
      ),
    ).rejects.toBeInstanceOf(InvalidRequestError);

    const [ended] = await run(
      db
        .select()
        .from(eventMapAssignmentHistoryTable)
        .where(eq(eventMapAssignmentHistoryTable.mapId, "a")),
    );

    expect(ended?.unassignedAt).toEqual(new Date(bounds.maxSpawnTime));
    await run(assignments.assignMember(guild, "e", "a", 3));
    await run(expire());
    expect(
      await run(
        db
          .select({ member: eventMapToMemberTable.B })
          .from(eventMapToMemberTable)
          .orderBy(eventMapToMemberTable.B),
      ),
    ).toEqual([{ member: 2 }, { member: 3 }]);
  } finally {
    await boundary.dispose();
  }
});

it("keeps a private checkpoint override scoped, rejects duplicate and stale edits and supports restoring catalog data", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const { database: db, run } = boundary;
    await prepare(boundary);
    const catalog = makeEventCatalogMutations(db, redis);

    const change = (
      spotOverrides: number[][] | null,
      expectedSpotOverrides: number[][] | null = null,
    ) =>
      run(
        catalog.setSpots(guild, "e", "a", "a", {
          spotOverrides,
          expectedSpotOverrides,
        }),
      );

    const points = [
      [0, 0],
      [32, 33],
    ];

    await expect(
      change([
        [1, 2],
        [1, 2],
      ]),
    ).rejects.toBeInstanceOf(InvalidRequestError);
    await change(points);
    await expect(change([])).rejects.toBeInstanceOf(ResourceConflictError);
    expect(
      await run(
        db
          .select({ spots: eventMapTable.spotOverrides })
          .from(eventMapTable)
          .orderBy(eventMapTable.id),
      ),
    ).toEqual([{ spots: points }, { spots: null }]);
    await change([], points);
    await change(null, []);
    expect(
      await run(
        db.select({ spots: eventMapTable.spotOverrides }).from(eventMapTable),
      ),
    ).toEqual([{ spots: null }, { spots: null }]);
  } finally {
    await boundary.dispose();
  }
});
