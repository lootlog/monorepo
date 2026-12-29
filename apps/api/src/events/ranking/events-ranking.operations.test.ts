import { makeEventReadCache } from "#src/events/catalog/event-read-cache.service";
import { buildTimerKey } from "#src/timers/timer-key";
import { afterEach, beforeEach, expect, it, setSystemTime } from "bun:test";
import { Effect } from "effect";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../../test/organization-fixtures.js";
import {
  eventTable,
  eventWindowTable,
  eventHeroNpcTable,
} from "#src/database/drizzle/event.schema";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { timerTable } from "#src/database/drizzle/timer.schema";
import { makeEventHeroSummary } from "#src/events/kills/event-hero-summary";
import { makeEventTimersPort } from "#src/events/respawn/event-timers.port";
import { makeEventTimerStore } from "#src/events/respawn/event-timer.repository";
import { makeEventAccess } from "#src/events/event-access";
import { makeRedisLockManager } from "#src/redis/redlock";
import { makeEventsRanking } from "./events-ranking.operations.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const unexpected = () => Effect.die("Unexpected external operation");

it("filters hero timers by NPC level before exposing their public projection", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const database = boundary.database;
    const now = new Date(fixedNow);
    await boundary.run(
      database.insert(guildTable).values(createGuildFixture()),
    );
    await boundary.run(
      database.insert(memberTable).values(createMemberFixture()),
    );
    await boundary.run(
      database.insert(eventTable).values({
        id: "event-1",
        guildId: "guild-1",
        name: "Event",
        startsAt: now,
        world: "Aldous",
        updatedAt: now,
      }),
    );

    const heroes = [
      { npcId: 1, npcName: "Low", npcLvl: 50 },
      { npcId: 2, npcName: "High", npcLvl: 300 },
      { npcId: 3, npcName: "Unknown", npcLvl: null },
    ];

    await boundary.run(
      database.insert(eventHeroNpcTable).values(
        heroes.map((hero) => ({
          ...hero,
          id: `hero-${hero.npcId}`,
          eventId: "event-1",
        })),
      ),
    );
    await boundary.run(
      database.insert(timerTable).values(
        heroes.map((hero) => ({
          guildId: "guild-1",
          world: "Aldous",
          npcId: hero.npcId,
          timerKey: buildTimerKey(hero.npcId, hero.npcName),
          createdById: 1,
          minSpawnTime: now,
          maxSpawnTime: now,
          updatedAt: now,
          npc: { name: hero.npcName, icon: "hero.png", lvl: hero.npcLvl },
        })),
      ),
    );

    const redis = {
      invalidateScopes: unexpected,
      getOrSetJson: <A, E>(options: {
        readonly factory: Effect.Effect<A, E>;
      }) => options.factory,
    };

    const timers = makeEventTimersPort({
      store: makeEventTimerStore(database),
      redis,
      locks: makeRedisLockManager({ eval: unexpected }),
      amqp: { publish: unexpected },
    });

    const summary = makeEventHeroSummary(
      database,
      makeEventReadCache(redis),
      timers,
    );

    const ranking = makeEventsRanking(
      { getRanking: unexpected, getEditHistories: unexpected },
      { getEvent: unexpected },
      makeEventAccess(database),
      {
        getPending: unexpected,
        acknowledgeExpired: unexpected,
        confirm: unexpected,
      },
      { updateRanking: unexpected, updateKillPoint: unexpected },
      summary,
    );

    const getTimers = (
      permissions: Capability[] = [
        Capability.LOOTLOG_EVENTS_READ,
        Capability.LOOTLOG_TIMERS_READ,
        Capability.LOOTLOG_TIMERS_HEROES_READ,
      ],
    ) =>
      boundary.run(
        ranking.getEventHeroTimers(
          { id: "guild-1" },
          "event-1",

          [
            {
              id: "role-1",
              guildId: "guild-1",
              name: "Role",
              color: null,
              position: null,
              permissions,
              lvlRangeFrom: 1,
              lvlRangeTo: 100,
              createdAt: now,
              updatedAt: now,
            },
          ],
          createAccessPolicy({
            capabilities: permissions,
          }),
        ),
      );

    const eventReader = [Capability.LOOTLOG_EVENTS_READ];
    expect(await getTimers(eventReader)).toEqual([]);
    expect(await getTimers([Capability.ADMIN])).toHaveLength(3);
    const visible = await getTimers();
    expect(visible.map((timer) => timer.npc.name).sort()).toEqual([
      "Low",
      "Unknown",
    ]);
    expect(visible.every((timer) => !("npcLvl" in timer))).toBe(true);
    expect(visible.every((timer) => !("lvl" in timer.npc))).toBe(true);

    const window = {
      actorMemberId: 1,
      minSpawnTime: new Date("2026-12-01T10:00:00Z"),
      maxSpawnTime: new Date("2026-12-01T11:00:00Z"),
      openedAt: new Date("2026-12-01T09:00:00Z"),
    };

    await boundary.run(
      database.insert(eventWindowTable).values([
        {
          ...window,
          id: "cancelled",
          heroNpcId: "hero-3",
          outcome: "CANCELLED",
          closedAt: now,
        },
        {
          ...window,
          id: "old",
          heroNpcId: "hero-1",
          outcome: "REVIEW",
          openedAt: new Date("2026-12-01T08:00:00Z"),
          minSpawnTime: new Date("2026-12-01T09:00:00Z"),
        },
        { ...window, id: "pending", heroNpcId: "hero-1", outcome: "REVIEW" },
      ]),
    );
    expect(await getTimers()).toMatchObject([
      {
        heroId: "hero-1",
        windowId: null,
        world: "Aldous",
        reviewOnly: true,
        minSpawnTime: window.minSpawnTime,
        maxSpawnTime: window.maxSpawnTime,
        reviews: [{ id: "pending" }, { id: "old" }],
      },
    ]);
    await boundary.run(
      database.insert(eventWindowTable).values({
        ...window,
        id: "current",
        heroNpcId: "hero-1",
        openedAt: now,
        minSpawnTime: now,
        maxSpawnTime: now,
      }),
    );
    expect(await getTimers(eventReader)).toMatchObject([
      {
        windowId: "current",
        reviewOnly: false,
        minSpawnTime: now,
        reviews: [{ id: "pending" }, { id: "old" }],
      },
    ]);

    await boundary.run(
      database.insert(eventHeroNpcTable).values({
        id: "unbound",
        eventId: "event-1",
        npcName: "Ice",
        npcLvl: 60,
        npcType: "EVENT_HERO",
      }),
    );

    const iceTimer = (npcId: number, lvl = 60, type = "EVENT_HERO") => ({
      guildId: "guild-1",
      world: "Aldous",
      npcId,
      timerKey: buildTimerKey(npcId, "Ice"),
      createdById: 1,
      minSpawnTime: now,
      maxSpawnTime: now,
      updatedAt: now,
      npc: { name: "Ice", lvl, type },
    });

    const unbound = async () =>
      (await getTimers()).filter((row) => row.heroId === "unbound");

    await boundary.run(
      database.insert(timerTable).values([
        iceTimer(4, 300),
        iceTimer(5, 60, "TITAN"),
        {
          ...iceTimer(6),
          maxSpawnTime: new Date(now.getTime() - 1),
          minSpawnTime: new Date(now.getTime() - 60000),
        },
      ]),
    );
    expect(await unbound()).toEqual([]);
    await boundary.run(
      database.insert(eventHeroNpcTable).values({
        id: "titan",
        eventId: "event-1",
        npcName: "Titan",
        npcId: 5,
        npcLvl: 60,
        npcType: "TITAN",
      }),
    );
    expect((await getTimers()).some((row) => row.heroId === "titan")).toBe(
      false,
    );

    const titanReader = await getTimers([
      Capability.LOOTLOG_EVENTS_READ,
      Capability.LOOTLOG_TIMERS_READ,
      Capability.LOOTLOG_TIMERS_TITANS_READ,
    ]);

    expect(titanReader.some((row) => row.heroId === "titan")).toBe(true);
    await boundary.run(database.insert(timerTable).values(iceTimer(7)));
    expect(await unbound()).toMatchObject([{ npcId: 7 }]);
    await boundary.run(database.insert(timerTable).values(iceTimer(8)));
    expect(await unbound()).toEqual([]);
  } finally {
    await boundary.dispose();
  }
});
