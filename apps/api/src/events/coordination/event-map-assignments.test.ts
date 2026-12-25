import { eq } from "drizzle-orm";
import {
  eventTable,
  eventHeroNpcTable,
  eventMapTable,
  eventMapCoverageGapTable,
  eventMapToMemberTable,
} from "#src/database/drizzle/event.schema";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  setSystemTime,
} from "bun:test";
import { Effect, Logger } from "effect";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { makeEventMapAssignments } from "#src/events/coordination/event-map-assignments";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

describe("event map assignments Effect module", () => {
  it("rejects an unscoped map before reading timers or publishing", async () => {
    const getEventRespawnTimer = mock(() =>
      Effect.die("unexpected timer read"),
    );

    const publish = mock(() => Effect.die("unexpected publish"));
    const boundary = await createDatabaseBoundary();

    try {
      const assignments = makeEventMapAssignments(
        boundary.database,
        {
          invalidateScopes: () =>
            Effect.die(new Error("Unexpected cache invalidation")),
        },
        { getEventRespawnTimer },
        { publish },
      );

      const warnings: unknown[] = [];

      await expect(
        boundary.run(
          assignments
            .assignMember({ id: "guild-1" }, "event-1", "map-1", 1)
            .pipe(
              Effect.provide(
                Logger.layer([
                  Logger.make(({ logLevel, message }) => {
                    if (logLevel === "Warn") warnings.push(message);
                  }),
                ]),
              ),
            ),
        ),
      ).rejects.toBeInstanceOf(ResourceNotFoundError);
      expect(warnings).toEqual([]);
      expect(getEventRespawnTimer).not.toHaveBeenCalled();
      expect(publish).not.toHaveBeenCalled();
    } finally {
      await boundary.dispose();
    }
  });
});

it.each([300, null])(
  "publishes source hero visibility after unassigning a map (%s)",
  async (npcLvl) => {
    const boundary = await createDatabaseBoundary();
    const publish = mock(() => Effect.void);

    try {
      await boundary.run(
        boundary.database.insert(guildTable).values({
          id: "guild-1",
          name: "Guild",
          ownerId: "owner",
          updatedAt: fixedNow,
        }),
      );
      await boundary.run(
        boundary.database.insert(eventTable).values({
          id: "event-1",
          guildId: "guild-1",
          name: "Event",
          world: "world",
          updatedAt: fixedNow,
        }),
      );
      await boundary.run(
        boundary.database.insert(eventHeroNpcTable).values({
          id: "hero-1",
          eventId: "event-1",
          npcName: "Hero",
          npcLvl,
        }),
      );
      await boundary.run(
        boundary.database.insert(eventMapTable).values({
          id: "map-1",
          heroNpcId: "hero-1",
          mapId: 1,
          mapName: "Map",
          updatedAt: fixedNow,
        }),
      );

      const assignments = makeEventMapAssignments(
        boundary.database,
        {
          invalidateScopes: () => Effect.void,
        },
        { getEventRespawnTimer: () => Effect.die("Unexpected timer read") },
        { publish },
      );

      await boundary.run(
        assignments.unassignMember({ id: "guild-1" }, "event-1", "map-1"),
      );

      expect(
        await boundary.run(
          boundary.database
            .select({
              mapId: eventMapCoverageGapTable.mapId,
              type: eventMapCoverageGapTable.gapType,
            })
            .from(eventMapCoverageGapTable),
        ),
      ).toEqual([{ mapId: "map-1", type: "UNASSIGNED" }]);
      expect(publish).toHaveBeenCalledWith(
        RabbitRoutingKey.EVENT_MAP_STATUS_UPDATE,
        {
          guildId: "guild-1",
          eventId: "event-1",
          mapId: "map-1",
          heroNpcLvl: npcLvl,
        },
      );
    } finally {
      await boundary.dispose();
    }
  },
);

it("refuses an assignment without a window by code, keeping the text older clients match", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    await boundary.run(
      boundary.database.insert(guildTable).values({
        id: "guild-1",
        name: "Guild",
        ownerId: "owner",
        updatedAt: fixedNow,
      }),
    );
    await boundary.run(
      boundary.database.insert(eventTable).values({
        id: "event-1",
        guildId: "guild-1",
        name: "Event",
        world: "world",
        updatedAt: fixedNow,
      }),
    );
    await boundary.run(
      boundary.database.insert(eventHeroNpcTable).values({
        id: "hero-1",
        eventId: "event-1",
        npcName: "Hero",
        npcId: 7,
      }),
    );
    await boundary.run(
      boundary.database.insert(eventMapTable).values({
        id: "map-1",
        heroNpcId: "hero-1",
        mapId: 1,
        mapName: "Map",
        updatedAt: fixedNow,
      }),
    );
    await boundary.run(
      boundary.database.insert(memberTable).values({
        id: 1,
        userId: "member",
        guildId: "guild-1",
        name: "Member",
        active: true,
        updatedAt: fixedNow,
      }),
    );

    const assignments = makeEventMapAssignments(
      boundary.database,
      { invalidateScopes: () => Effect.void },
      { getEventRespawnTimer: () => Effect.succeed(null) },
      { publish: () => Effect.void },
    );

    await expect(
      boundary.run(
        assignments.assignMember({ id: "guild-1" }, "event-1", "map-1", 1),
      ),
    ).rejects.toMatchObject({
      body: {
        code: "EVENT_NO_TIMER",
        message: "Cannot assign members without an active respawn window",
      },
    });
  } finally {
    await boundary.dispose();
  }
});

it("keeps members who left the Discord server off map assignments", async () => {
  const boundary = await createDatabaseBoundary();
  const now = fixedNow.getTime();

  try {
    await boundary.run(
      boundary.database.insert(guildTable).values({
        id: "guild-1",
        name: "Guild",
        ownerId: "owner",
        updatedAt: fixedNow,
      }),
    );
    await boundary.run(
      boundary.database.insert(eventTable).values({
        id: "event-1",
        guildId: "guild-1",
        name: "Event",
        world: "world",
        updatedAt: fixedNow,
      }),
    );
    await boundary.run(
      boundary.database.insert(eventHeroNpcTable).values({
        id: "hero-1",
        eventId: "event-1",
        npcName: "Hero",
        npcId: 7,
      }),
    );
    await boundary.run(
      boundary.database.insert(eventMapTable).values({
        id: "map-1",
        heroNpcId: "hero-1",
        mapId: 1,
        mapName: "Map",
        updatedAt: fixedNow,
      }),
    );
    await boundary.run(
      boundary.database.insert(memberTable).values(
        [
          { id: 1, userId: "stays", active: true },
          { id: 2, userId: "left-assigned", active: false },
          { id: 3, userId: "left-unassigned", active: false },
        ].map((member) => ({
          ...member,
          guildId: "guild-1",
          name: member.userId,
          updatedAt: fixedNow,
        })),
      ),
    );
    await boundary.run(
      boundary.database
        .insert(eventMapToMemberTable)
        .values({ A: "map-1", B: 2 }),
    );

    const assignments = makeEventMapAssignments(
      boundary.database,
      {
        invalidateScopes: () => Effect.void,
      },
      {
        getEventRespawnTimer: () =>
          Effect.succeed({
            createdById: 1,
            guildId: "guild-1",
            npcId: 7,
            timerKey: "7:Hero",
            world: "world",
            minSpawnTime: new Date(now - 60_000),
            maxSpawnTime: new Date(now + 3_600_000),
            latestRespBaseSeconds: 0,
            latestRespawnRandomness: 0,
            tempId: null,
            wasReset: false,
            npc: {},
            windowOpenedAt: null,
            entranceClosesAt: null,
            actorCharacterSnapshotId: null,
            actorCharacterLvl: null,
            deletedAt: null,
            createdAt: new Date(now),
            updatedAt: new Date(now),
          }),
      },
      { publish: () => Effect.void },
    );

    await expect(
      boundary.run(
        assignments.assignMember({ id: "guild-1" }, "event-1", "map-1", 3),
      ),
    ).rejects.toBeInstanceOf(ResourceNotFoundError);

    await boundary.run(
      assignments.assignMember({ id: "guild-1" }, "event-1", "map-1", 1),
    );

    expect(
      await boundary.run(
        boundary.database
          .select({ memberId: eventMapToMemberTable.B })
          .from(eventMapToMemberTable)
          .innerJoin(memberTable, eq(memberTable.id, eventMapToMemberTable.B))
          .where(eq(memberTable.active, true)),
      ),
    ).toEqual([{ memberId: 1 }]);
  } finally {
    await boundary.dispose();
  }
});
