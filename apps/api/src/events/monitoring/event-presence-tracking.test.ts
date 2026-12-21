import { snapshotOpenWindows } from "../kills/event-scoring-revision.js";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  setSystemTime,
} from "bun:test";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../../test/organization-fixtures.js";
import {
  eventHeroNpcTable,
  eventMapCoverageGapTable,
  eventMapAssignmentHistoryTable,
  eventMapTable,
  eventMapToMemberTable,
  eventPresenceLogTable,
  eventTable,
  eventWindowTable,
} from "#src/database/drizzle/event.schema";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { timerTable } from "#src/database/drizzle/timer.schema";
import {
  eventReadCacheScope,
  makeEventReadCache,
} from "#src/events/catalog/event-read-cache.service";
import { makeEventTimersPort } from "#src/events/respawn/event-timers.port";
import { makeEventTimerStore } from "#src/events/respawn/event-timer.repository";
import { makeRedisLockManager } from "#src/redis/redlock";
import { buildTimerKey } from "#src/timers/timer-key";
import { makeEventPresenceTracking } from "./event-presence-tracking.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const unexpected = () => Effect.die("Unexpected external operation");

const EVENT_MAP = "Kwieciste Przejście";

describe("event presence tracking", () => {
  let boundary: Awaited<ReturnType<typeof createDatabaseBoundary>>;

  beforeEach(async () => {
    boundary = await createDatabaseBoundary();
    const database = boundary.database;
    const now = new Date(fixedNow);
    const past = new Date(now.getTime() - 60 * 60 * 1000);

    await boundary.run(
      database
        .insert(guildTable)
        .values([
          createGuildFixture(),
          createGuildFixture({ id: "guild-2", ownerId: "owner-2" }),
        ]),
    );
    await boundary.run(
      database
        .insert(memberTable)
        .values(createMemberFixture({ globalUserId: "user" })),
    );
    await boundary.run(
      database.insert(eventTable).values([
        {
          id: "active",
          guildId: "guild-1",
          name: "Active",
          world: "Aldous",
          startsAt: past,
          updatedAt: now,
        },
        {
          id: "ended",
          guildId: "guild-1",
          name: "Ended",
          world: "Aldous",
          startsAt: past,
          endsAt: new Date(now.getTime() - 60 * 1000),
          updatedAt: now,
        },
        {
          id: "other-organization",
          guildId: "guild-2",
          name: "Other",
          world: "Aldous",
          startsAt: past,
          updatedAt: now,
        },
      ]),
    );
    await boundary.run(
      database.insert(eventHeroNpcTable).values(
        ["active", "ended", "other-organization"].map((eventId) => ({
          id: `hero-${eventId}`,
          eventId,
          npcId: 1,
          npcName: "Hero",
          npcLvl: 100,
        })),
      ),
    );
    await boundary.run(
      database.insert(eventMapTable).values([
        {
          id: "map-active",
          heroNpcId: "hero-active",
          mapId: 1,
          mapName: EVENT_MAP,
          updatedAt: now,
        },
        {
          id: "map-ended",
          heroNpcId: "hero-ended",
          mapId: 2,
          mapName: "Ended map",
          updatedAt: now,
        },
        {
          id: "map-other-organization",
          heroNpcId: "hero-other-organization",
          mapId: 3,
          mapName: "Other Organization map",
          updatedAt: now,
        },
      ]),
    );
    await boundary.run(
      database.insert(eventMapToMemberTable).values({ A: "map-active", B: 1 }),
    );
    await boundary.run(
      database.insert(timerTable).values(
        ["guild-1", "guild-2"].map((guildId) => ({
          guildId,
          world: "Aldous",
          npcId: 1,
          timerKey: buildTimerKey(1, "Hero"),
          createdById: 1,
          minSpawnTime: now,
          maxSpawnTime: now,
          updatedAt: now,
          npc: { name: "Hero", icon: "hero.png", lvl: 100 },
        })),
      ),
    );
  });

  afterEach(async () => {
    await boundary.dispose();
  });

  const makeTracking = () => {
    const database = boundary.database;
    const lockCalls = mock(() => Effect.succeed(1));

    const invalidated = new Set<string>();
    const freshAtPublish: boolean[] = [];
    const emitted: Array<{ routingKey: string; payload: unknown }> = [];

    const redis = { invalidateScopes: unexpected };

    const tracking = makeEventPresenceTracking(
      database,
      makeEventTimersPort({
        store: makeEventTimerStore(database),
        redis,
        locks: makeRedisLockManager({ eval: unexpected }),
        amqp: { publish: unexpected },
      }),
      makeRedisLockManager({ eval: lockCalls }),
      {
        emit: (routingKey, payload) =>
          Effect.sync(() => {
            freshAtPublish.push(
              invalidated.delete(eventReadCacheScope("guild-1", "active")),
            );
            emitted.push({ routingKey, payload });
          }),
      },
      makeEventReadCache({
        getOrSetJson: (options) => options.factory,
        invalidateScopes: (...scopes) =>
          Effect.sync(() => {
            for (const scope of scopes) invalidated.add(scope);
          }),
      }),
    );

    const presenceLogs = () =>
      boundary.run(
        database
          .select({
            mapId: eventPresenceLogTable.mapId,
            endedAt: eventPresenceLogTable.endedAt,
          })
          .from(eventPresenceLogTable),
      );

    return { tracking, lockCalls, emitted, presenceLogs, freshAtPublish };
  };

  it("records presence and publishes map status for an active event map", async () => {
    const { tracking, lockCalls, emitted, presenceLogs, freshAtPublish } =
      makeTracking();

    await boundary.run(
      tracking.handlePlayerPresenceChange("guild-1", EVENT_MAP, "user-1", true),
    );

    expect(lockCalls).toHaveBeenCalled();
    expect(await presenceLogs()).toEqual([
      { mapId: "map-active", endedAt: null },
    ]);
    expect(emitted).toEqual([
      {
        routingKey: RabbitRoutingKey.EVENT_MAP_STATUS_UPDATE,
        payload: {
          guildId: "guild-1",
          eventId: "active",
          mapId: "map-active",
          heroNpcLvl: 100,
          reason: "presence",
        },
      },
    ]);

    await boundary.run(
      tracking.handlePlayerPresenceChange(
        "guild-1",
        EVENT_MAP,
        "user-1",
        false,
      ),
    );

    expect((await presenceLogs())[0]?.endedAt).toBeInstanceOf(Date);
    expect(emitted).toHaveLength(2);

    await boundary.run(
      tracking.handlePlayerPresenceChange("guild-1", EVENT_MAP, "user-1", true),
    );
    expect(freshAtPublish).toEqual([false, true, true]);
  });

  it("tracks only the local window's world and map, preserving other sessions through AFK, duplicates and delayed arrivals", async () => {
    const { tracking, lockCalls } = makeTracking();
    const db = boundary.database;
    await boundary.run(
      db
        .update(guildTable)
        .set({ ownerId: "user-1" })
        .where(eq(guildTable.id, "guild-1")),
    );
    await boundary.run(
      db
        .update(eventHeroNpcTable)
        .set({ guardMode: "AUTOMATIC", npcType: "EVENT_HERO" }),
    );
    await boundary.run(db.delete(eventMapToMemberTable));
    await boundary.run(db.delete(timerTable));
    await boundary.run(
      db.insert(eventWindowTable).values({
        id: "window",
        heroNpcId: "hero-active",
        actorMemberId: 1,
        openedAt: fixedNow,
        minSpawnTime: fixedNow,
        maxSpawnTime: new Date(+fixedNow + 60000),
      }),
    );

    await boundary.run(snapshotOpenWindows(db, "active"));
    await boundary.run(
      db
        .update(eventHeroNpcTable)
        .set({ guardMode: "ACTIVE_ASSIGNED", minCharacterLevel: 90 })
        .where(eq(eventHeroNpcTable.id, "hero-active")),
    );

    const scope = {
      userId: "user",
      world: "Aldous",
      mapId: 1,
      characterId: 1,
      characterLevel: 50,
      sessionId: "A",
      observedAt: +fixedNow,
    };

    const send = (change: Partial<typeof scope>, present = true, afk = false) =>
      boundary.run(
        tracking.handlePlayerPresenceChange(
          "guild-1",
          EVENT_MAP,
          "user-1",
          present,
          afk,
          { ...scope, ...change },
        ),
      );

    await send({ world: "Other" });
    await send({ mapId: 2 });
    expect(lockCalls).not.toHaveBeenCalled();
    await send({});
    await send({ sessionId: "B", characterId: 2, characterLevel: 49 });
    setSystemTime(+fixedNow + 5000);
    await send({ observedAt: +fixedNow + 3000 }, true, true);
    await send({ observedAt: +fixedNow + 3000 }, true, true);
    await send({ observedAt: +fixedNow + 1000 });
    await send({ observedAt: +fixedNow + 5000 }, false);
    await send({ observedAt: +fixedNow + 4000 });
    const late = { sessionId: "C", characterId: 3 };
    await send({ ...late, observedAt: +fixedNow + 5000 }, false);
    await send({ ...late, observedAt: +fixedNow + 5000 }, false);
    await send({ ...late, observedAt: +fixedNow + 1000 });

    const rows = await boundary.run(
      db
        .select()
        .from(eventPresenceLogTable)
        .orderBy(
          eventPresenceLogTable.characterId,
          eventPresenceLogTable.startedAt,
        ),
    );

    expect(rows).toMatchObject([
      {
        sessionId: "A",
        eligible: true,
        isAfk: false,
        endedAt: new Date(+fixedNow + 3000),
      },
      { sessionId: "A", isAfk: true, endedAt: new Date(+fixedNow + 5000) },
      { sessionId: "B", eligible: false, isAfk: false, endedAt: null },
      {
        sessionId: "C",
        eligible: true,
        isAfk: false,
        startedAt: new Date(+fixedNow + 1000),
        endedAt: new Date(+fixedNow + 5000),
      },
    ]);
  });

  it("bridges only a confirmed return by the same character after a short disconnect", async () => {
    const { tracking } = makeTracking();
    const db = boundary.database;
    await boundary.run(db.update(guildTable).set({ ownerId: "user-1" }));
    await boundary.run(
      db
        .update(eventHeroNpcTable)
        .set({ guardMode: "AUTOMATIC", npcType: "EVENT_HERO" }),
    );

    const send = (
      seconds: number,
      sessionId: string,
      characterId: number,
      present = true,
      disconnected = false,
    ) => {
      setSystemTime(+fixedNow + seconds * 1000);

      return boundary.run(
        tracking.handlePlayerPresenceChange(
          "guild-1",
          EVENT_MAP,
          "user-1",
          present,
          false,
          {
            userId: "user",
            world: "Aldous",
            mapId: 1,
            characterId,
            characterLevel: 50,
            sessionId,
            observedAt: +fixedNow + seconds * 1000,
            disconnected,
          },
        ),
      );
    };

    await send(0, "A", 1);
    await send(1, "A", 1, false, true);
    await send(3, "B", 2);
    await send(16, "C", 1);
    await send(19, "C", 1, false);
    await send(21, "D", 1);
    await send(22, "D", 1, false, true);
    await send(38, "E", 1);

    const rows = await boundary.run(
      db
        .select()
        .from(eventPresenceLogTable)
        .orderBy(eventPresenceLogTable.startedAt),
    );

    expect(
      rows.map((row) => [
        row.sessionId,
        row.endedAt && (+row.endedAt - +fixedNow) / 1000,
      ]),
    ).toEqual([
      ["A", 16],
      ["B", null],
      ["C", 19],
      ["D", 22],
      ["E", null],
    ]);
  });

  it("does not reactivate a cancelled local window from a shared timer", async () => {
    const { tracking } = makeTracking();
    const db = boundary.database;
    await boundary.run(
      db.insert(eventWindowTable).values({
        id: "window",
        heroNpcId: "hero-active",
        actorMemberId: 1,
        openedAt: fixedNow,
        minSpawnTime: fixedNow,
        maxSpawnTime: new Date(+fixedNow + 60000),
        closedAt: fixedNow,
        outcome: "CANCELLED",
      }),
    );
    await boundary.run(
      tracking.handlePlayerPresenceChange("guild-1", EVENT_MAP, "user-1", true),
    );
    expect(
      await boundary.run(db.select().from(eventPresenceLogTable)),
    ).toHaveLength(0);
  });

  it("expires only overdue volunteers and closes their history once at the deadline", async () => {
    const { tracking } = makeTracking();
    const db = boundary.database;
    const deadline = new Date(+fixedNow + 5000);
    await boundary.run(
      db.insert(eventMapAssignmentHistoryTable).values({
        id: "history",
        mapId: "map-active",
        heroNpcId: "hero-active",
        memberId: 1,
        assignedAt: fixedNow,
      }),
    );
    await boundary.run(
      db.update(eventMapToMemberTable).set({ reconfirmBy: deadline }),
    );
    await boundary.run(tracking.expireAssignments());
    expect(
      await boundary.run(db.select().from(eventMapToMemberTable)),
    ).toHaveLength(1);
    setSystemTime(+fixedNow + 6000);
    await boundary.run(tracking.expireAssignments());
    await boundary.run(tracking.expireAssignments());
    expect(
      await boundary.run(db.select().from(eventMapToMemberTable)),
    ).toHaveLength(0);
    expect(
      await boundary.run(db.select().from(eventMapAssignmentHistoryTable)),
    ).toMatchObject([{ unassignedAt: deadline }]);
    expect(
      await boundary.run(db.select().from(eventMapCoverageGapTable)),
    ).toMatchObject([{ gapType: "UNASSIGNED", startedAt: deadline }]);
  });

  it("moves a map whose assignees all left from uncovered to unassigned", async () => {
    const { tracking } = makeTracking();
    const database = boundary.database;

    await boundary.run(
      database
        .update(memberTable)
        .set({ active: false })
        .where(eq(memberTable.id, 1)),
    );
    await boundary.run(
      database.insert(memberTable).values(
        createMemberFixture({
          id: 2,
          userId: "user-2",
          globalUserId: "user-2",
        }),
      ),
    );
    await boundary.run(
      database.insert(eventMapCoverageGapTable).values({
        id: "uncovered",
        mapId: "map-active",
        heroNpcId: "hero-active",
        gapType: "UNCOVERED",
        startedAt: fixedNow,
      }),
    );

    await boundary.run(
      tracking.handlePlayerPresenceChange("guild-1", EVENT_MAP, "user-2", true),
    );

    const gaps = await boundary.run(
      database
        .select({
          gapType: eventMapCoverageGapTable.gapType,
          endedAt: eventMapCoverageGapTable.endedAt,
        })
        .from(eventMapCoverageGapTable),
    );

    expect(
      gaps.map(({ gapType, endedAt }) => ({ gapType, open: endedAt === null })),
    ).toEqual(
      expect.arrayContaining([
        { gapType: "UNCOVERED", open: false },
        { gapType: "UNASSIGNED", open: true },
      ]),
    );
    expect(gaps).toHaveLength(2);
  });

  it.each([
    { name: "a map outside every event", mapName: "Ithan" },
    { name: "a map of an ended event", mapName: "Ended map" },
    {
      name: "a map active only in another Organization",
      mapName: "Other Organization map",
    },
  ])("skips the lock and all writes for $name", async ({ mapName }) => {
    const { tracking, lockCalls, emitted, presenceLogs } = makeTracking();

    await boundary.run(
      tracking.handlePlayerPresenceChange("guild-1", mapName, "user-1", true),
    );

    expect(lockCalls).not.toHaveBeenCalled();
    expect(await presenceLogs()).toEqual([]);
    expect(emitted).toEqual([]);
  });
});
