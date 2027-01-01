import { eq } from "drizzle-orm";
import { snapshotOpenWindows } from "../kills/event-scoring-revision.js";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import { setSystemTime, describe, expect, it, mock } from "bun:test";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Effect } from "effect";
import {
  eventHeroNpcTable,
  eventWindowTable,
  eventMapLocationTable,
  eventMapTable,
  eventMapToMemberTable,
  eventRankingTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import {
  guildTable,
  memberTable,
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";

import type { RedisGetOrSetJsonOptions } from "#src/redis/redis.service";

import { makeEventsCatalogRead } from "#src/events/catalog/events-catalog-read";

describe("event catalog read Effect module", () => {
  it("returns the established cached overview without touching Drizzle", async () => {
    const cachedEvent = {
      id: "event-1",
      guildId: "guild-1",
      name: "Event",
      world: "tempest",
      startsAt: new Date("2026-08-16T10:00:00.000Z"),
      endsAt: null,
      createdAt: new Date("2026-08-16T09:00:00.000Z"),
      updatedAt: new Date("2026-08-16T09:00:00.000Z"),
      basePointsPerKill: 1,
      assignmentTimeoutMinutes: 5,
      participationConfirmationMinutes: 0,
      mapAssignmentCap: null,
      scoringMode: "SIMPLE" as const,
      scoringRules: null,
      rulebookMarkdown: null,
      active: true,
      heroNpcs: [],
    };

    const cacheRead = mock(() => undefined);

    const redis = {
      getOrSetJson<T, E>(options: RedisGetOrSetJsonOptions<T, E>) {
        cacheRead();

        return Effect.succeed(
          options.codec.parse(options.codec.stringify(cachedEvent)),
        );
      },
    };

    const boundary = await createDatabaseBoundary();

    try {
      const catalog = makeEventsCatalogRead(boundary.database, redis);

      const result = await boundary.run(
        catalog.getEvent(
          { id: "guild-1" },
          "event-1",
          [],
          createAccessPolicy({ capabilities: [] }),
        ),
      );

      expect(result).toEqual(cachedEvent);
      expect(cacheRead).toHaveBeenCalledTimes(1);
    } finally {
      await boundary.dispose();
    }
  });

  it("groups every hero's maps under its ordered locations exactly once", async () => {
    const boundary = await createDatabaseBoundary();

    try {
      const database = boundary.database;
      const now = new Date("2026-09-02T10:00:00.000Z");
      const current = new Date("2026-09-02T11:00:00.000Z");
      setSystemTime(current);
      await boundary.run(
        database.insert(guildTable).values({
          id: "guild-1",
          name: "Guild",
          ownerId: "owner",
          updatedAt: now,
        }),
      );
      await boundary.run(
        database.insert(eventTable).values({
          id: "event-1",
          guildId: "guild-1",
          name: "Event",
          world: "tempest",
          createdAt: now,
          updatedAt: now,
        }),
      );
      await boundary.run(
        database.insert(eventHeroNpcTable).values([
          { id: "hero-a", eventId: "event-1", npcName: "A", npcLvl: 100 },
          { id: "hero-b", eventId: "event-1", npcName: "B", npcLvl: 120 },
          { id: "hidden", eventId: "event-1", npcName: "Hidden", npcLvl: 300 },
        ]),
      );
      await boundary.run(
        database.insert(eventMapLocationTable).values([
          {
            id: "a-second",
            heroNpcId: "hero-a",
            name: "2",
            order: 1,
            updatedAt: now,
          },
          {
            id: "a-first",
            heroNpcId: "hero-a",
            name: "1",
            order: 0,
            updatedAt: now,
          },
          {
            id: "b-only",
            heroNpcId: "hero-b",
            name: "1",
            order: 0,
            updatedAt: now,
          },
          {
            id: "hidden-only",
            heroNpcId: "hidden",
            name: "1",
            order: 0,
            updatedAt: now,
          },
        ]),
      );

      const map = (
        id: string,
        heroNpcId: string,
        locationId: string | null,
        mapId: number,
      ) => ({ id, heroNpcId, locationId, mapId, mapName: id, updatedAt: now });

      await boundary.run(
        database
          .insert(eventMapTable)
          .values([
            map("a-first-late", "hero-a", "a-first", 30),
            map("a-first-early", "hero-a", "a-first", 10),
            map("a-second-map", "hero-a", "a-second", 20),
            map("a-standalone-late", "hero-a", null, 40),
            map("a-standalone-early", "hero-a", null, 5),
            map("b-located", "hero-b", "b-only", 10),
            map("b-standalone", "hero-b", null, 5),
            map("hidden-map", "hidden", "hidden-only", 10),
          ]),
      );
      await boundary.run(
        database.insert(roleTable).values([
          {
            id: "low",
            guildId: "guild-1",
            name: "Low",
            position: 1,
            color: 1,
            updatedAt: now,
          },
          {
            id: "top",
            guildId: "guild-1",
            name: "Top",
            position: 9,
            color: 9,
            updatedAt: now,
          },
        ]),
      );
      await boundary.run(
        database.insert(memberTable).values([
          {
            id: 1,
            userId: "user-1",
            guildId: "guild-1",
            name: "One",
            updatedAt: now,
          },
          {
            id: 2,
            userId: "user-2",
            guildId: "guild-1",
            name: "Two",
            updatedAt: now,
          },
        ]),
      );
      await boundary.run(
        database.insert(memberToRoleTable).values([
          { A: 1, B: "low" },
          { A: 1, B: "top" },
        ]),
      );
      await boundary.run(
        database.insert(eventMapToMemberTable).values([
          { A: "a-first-early", B: 2 },
          { A: "a-first-early", B: 1 },
          { A: "b-standalone", B: 1 },
        ]),
      );

      const redis = {
        getOrSetJson<T, E>(options: RedisGetOrSetJsonOptions<T, E>) {
          return options.factory.pipe(
            Effect.map((value) =>
              options.codec.parse(options.codec.stringify(value)),
            ),
          );
        },
      };

      const catalog = makeEventsCatalogRead(database, redis);

      await boundary.run(
        database.insert(eventWindowTable).values({
          id: "active",
          heroNpcId: "hero-a",
          actorMemberId: 1,
          openedAt: now,
          minSpawnTime: now,
          maxSpawnTime: new Date(now.getTime() + 60000),
        }),
      );
      await boundary.run(snapshotOpenWindows(database, "event-1"));
      await boundary.run(
        database
          .update(eventHeroNpcTable)
          .set({ guardMode: "AUTOMATIC", maxCharacterLevel: 90 })
          .where(eq(eventHeroNpcTable.id, "hero-a")),
      );

      const roles = [
        {
          id: "viewer",
          guildId: "guild-1",
          name: "Viewer",
          color: null,
          position: 0,
          permissions: [],
          lvlRangeFrom: 0,
          lvlRangeTo: 200,
          createdAt: now,
          updatedAt: now,
        },
      ];

      const fetchLayout = (heroId?: string) =>
        boundary.run(
          catalog.getEventMaps(
            { id: "guild-1" },
            "event-1",
            roles,
            createAccessPolicy({ capabilities: [] }),
            heroId,
          ),
        );

      await boundary.run(
        database.insert(eventWindowTable).values(
          ["hero-b", "hidden"].map((heroNpcId) => ({
            id: "open-" + heroNpcId,
            heroNpcId,
            actorMemberId: 1,
            openedAt: now,
            minSpawnTime: new Date(current.getTime() - 60000),
            maxSpawnTime: new Date(current.getTime() + 60000),
          })),
        ),
      );
      await boundary.run(
        database.insert(eventRankingTable).values(
          [
            { id: "r1", heroNpcName: "A", memberId: 1, totalPoints: 2 },
            { id: "r2", heroNpcName: "B", memberId: 2, totalPoints: 1 },
            { id: "r3", heroNpcName: "Hidden", memberId: 2, totalPoints: 20 },
          ].map((row) => ({ ...row, eventId: "event-1", updatedAt: now })),
        ),
      );

      const list = (memberId?: number) =>
        boundary.run(
          catalog.getEvents(
            { id: "guild-1" },
            createAccessPolicy({ capabilities: [] }),
            undefined,
            false,
            roles,
            memberId,
          ),
        );

      const card = (await list(1))[0];
      expect(card).toMatchObject({
        activeWindows: 2,
        memberCount: 2,
        gapCount: 0,
        myPlace: 1,
      });
      expect(card?.targetTimers?.map((timer) => timer.heroId).sort()).toEqual([
        "hero-a",
        "hero-b",
      ]);
      expect(
        card?.targetTimers?.find((timer) => timer.heroId === "hero-b"),
      ).toMatchObject({
        minSpawnTime: new Date(current.getTime() - 60000).toISOString(),
        maxSpawnTime: new Date(current.getTime() + 60000).toISOString(),
      });
      expect((await list())[0]).not.toHaveProperty("targetTimers");
      expect((await list(2))[0]?.myPlace).toBe(2);
      expect((await list())[0]).not.toHaveProperty("myPlace");

      const result = await fetchLayout();
      const focused = await fetchLayout("hero-a");
      expect(focused.heroNpcs).toEqual(
        result.heroNpcs.filter((hero) => hero.id === "hero-a"),
      );
      expect((await fetchLayout("not-in-scope")).heroNpcs).toEqual([]);

      expect(
        result.heroNpcs.find((hero) => hero.id === "hero-a"),
      ).toMatchObject({
        guardMode: "AUTOMATIC",
        maxCharacterLevel: 90,
        activeGuardMode: "ASSIGNED",
        activeMaxCharacterLevel: null,
      });

      const layout = result.heroNpcs.map((hero) => ({
        id: hero.id,
        locations: hero.locations.map((location) => ({
          id: location.id,
          maps: location.maps.map(({ id }) => id),
        })),
        maps: hero.maps.map(({ id }) => id),
      }));

      expect(layout).toEqual([
        {
          id: "hero-a",
          locations: [
            { id: "a-first", maps: ["a-first-early", "a-first-late"] },
            { id: "a-second", maps: ["a-second-map"] },
          ],
          maps: ["a-standalone-early", "a-standalone-late"],
        },
        {
          id: "hero-b",
          locations: [{ id: "b-only", maps: ["b-located"] }],
          maps: ["b-standalone"],
        },
      ]);

      const assignedMembers = (mapId: string) =>
        result.heroNpcs
          .flatMap((hero) => [
            ...hero.maps,
            ...hero.locations.flatMap((location) => location.maps),
          ])
          .find(({ id }) => id === mapId)?.assignedMembers;

      expect(assignedMembers("a-first-early")).toEqual([
        {
          id: 1,
          name: "One",
          avatar: null,
          userId: "user-1",
          roles: [{ position: 9, color: 9 }],
        },
        { id: 2, name: "Two", avatar: null, userId: "user-2", roles: [] },
      ]);
      expect(assignedMembers("b-standalone")).toEqual([
        {
          id: 1,
          name: "One",
          avatar: null,
          userId: "user-1",
          roles: [{ position: 9, color: 9 }],
        },
      ]);

      const mutation = await boundary.run(catalog.hydrateMutation("event-1"));

      expect(
        mutation.heroNpcs.map((hero) => ({
          id: hero.id,
          maps: hero.maps.map(({ id }) => id),
        })),
      ).toEqual([
        {
          id: "hero-a",
          maps: [
            "a-standalone-early",
            "a-first-early",
            "a-second-map",
            "a-first-late",
            "a-standalone-late",
          ],
        },
        { id: "hero-b", maps: ["b-standalone", "b-located"] },
        { id: "hidden", maps: ["hidden-map"] },
      ]);
    } finally {
      setSystemTime();
      await boundary.dispose();
    }
  });
});
