import { EventAuditAction } from "#src/events/event-audit";
import { makeEventLocationMutations } from "#src/events/catalog/event-location-mutations";
import { OperationError } from "@lootlog/instrumentation/operation";
import { Capability } from "@lootlog/schema/permissions";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { describe, expect, it } from "bun:test";
import { Effect, Schema } from "effect";
import { asc, eq } from "drizzle-orm";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import {
  eventActionTable,
  eventMapLocationTable,
  eventHeroKillTable,
  eventWindowTable,
  eventScoringRevisionTable,
  eventKillPointTable,
  eventMapAssignmentHistoryTable,
  eventMapCoverageGapTable,
  eventMapTable,
  eventRankingTable,
  eventTable,
  eventHeroNpcTable,
} from "#src/database/drizzle/event.schema";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import {
  InvalidRequestError,
  ResourceConflictError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import { UpdateEventRequest } from "#src/contracts/events/schemas";
import { makeEventsCatalogRead } from "#src/events/catalog/events-catalog-read";
import { makeEventUpdate } from "#src/events/catalog/event-update";
import { makeEventCatalogMutations } from "#src/events/catalog/event-catalog-mutations";
import { makeEventPointsStore } from "#src/events/kills/event-points.repository";

describe("event update Effect module", () => {
  it.each([
    {
      name: "rejects an inverted range without changing persistence",
      data: {
        startsAt: "2026-09-02T13:00:00.000Z",
        endsAt: "2026-09-02T12:00:00.000Z",
      },
      rejects: true,
    },
    {
      name: "rejects replacing hidden heroes without changing persistence",
      data: { heroNpcs: [] },
      rejects: true,
    },
    {
      name: "clears a scheduled end time with an explicit null request",
      data: { endsAt: null },
      rejects: false,
    },
  ])("$name", async ({ data, rejects }) => {
    const boundary = await createDatabaseBoundary();

    try {
      const database = boundary.database;
      const startsAt = new Date("2026-09-02T10:00:00.000Z");
      const endsAt = new Date("2026-09-02T12:00:00.000Z");
      await boundary.run(
        database.insert(guildTable).values({
          id: "guild-1",
          name: "Guild",
          ownerId: "owner",
          updatedAt: startsAt,
        }),
      );
      await boundary.run(
        database.insert(eventTable).values({
          id: "event-1",
          guildId: "guild-1",
          name: "Event",
          world: "tempest",
          startsAt,
          endsAt,
          updatedAt: startsAt,
        }),
      );
      await boundary.run(
        database.insert(eventHeroNpcTable).values({
          id: "hidden",
          eventId: "event-1",
          npcName: "Hidden",
          npcLvl: 300,
        }),
      );

      const catalog = makeEventsCatalogRead(database, {
        getOrSetJson: () =>
          Effect.die("Mutation hydration must read durable state"),
      });

      const updateEvent = makeEventUpdate(
        database,
        {
          invalidateScopes: () => Effect.void,
        },
        catalog,
      );

      const request = Schema.decodeSync(UpdateEventRequest)(data);

      const result = boundary.run(
        updateEvent(
          { id: "guild-1" },
          "event-1",
          request,
          [],
          createAccessPolicy({
            capabilities: [Capability.LOOTLOG_EVENTS_MANAGE],
          }),
        ),
      );

      if (rejects) {
        await expect(result).rejects.toBeInstanceOf(
          "heroNpcs" in data ? ResourceNotFoundError : InvalidRequestError,
        );
      } else {
        const updated = await result;
        expect(updated.endsAt).toBeNull();
        expect(updated.heroNpcs).toEqual([]);
      }

      expect(
        await boundary.run(database.select().from(eventHeroNpcTable)),
      ).toHaveLength(1);

      const rows = await boundary.run(
        database.select().from(eventTable).where(eq(eventTable.id, "event-1")),
      );

      expect(rows).toHaveLength(1);
      expect(rows[0]?.startsAt).toEqual(startsAt);
      expect(rows[0]?.endsAt).toEqual(rejects ? endsAt : null);
    } finally {
      await boundary.dispose();
    }
  });
});

type DatabaseBoundary = Awaited<ReturnType<typeof createDatabaseBoundary>>;

describe("event hero list history", () => {
  const redis = {
    invalidateScopes: () => Effect.void,
  };

  const managePolicy = createAccessPolicy({
    capabilities: [Capability.LOOTLOG_EVENTS_MANAGE],
  });

  const storedHeroList = [
    { npcId: 10, npcName: "Kotołak", maps: [{ mapId: 100, mapName: "Las" }] },
    {
      npcId: 20,
      npcName: "Mietek",
      maps: [{ mapId: 200, mapName: "Jaskinia" }],
    },
  ] as const;

  const withSeededEvent = async (
    test: (boundary: DatabaseBoundary) => Promise<void>,
  ) => {
    const boundary = await createDatabaseBoundary();
    const { database } = boundary;
    const now = new Date("2026-09-02T10:00:00.000Z");

    try {
      await boundary.run(
        database.insert(guildTable).values({
          id: "guild-1",
          name: "Guild",
          ownerId: "owner",
          updatedAt: now,
        }),
      );
      await boundary.run(
        database.insert(memberTable).values({
          id: 1,
          userId: "user-1",
          guildId: "guild-1",
          name: "Member",
          updatedAt: now,
        }),
      );
      await boundary.run(
        database.insert(eventTable).values({
          id: "event-1",
          guildId: "guild-1",
          name: "Event",
          world: "tempest",
          startsAt: now,
          updatedAt: now,
        }),
      );

      for (const [key, hero] of [
        ["a", storedHeroList[0]],
        ["b", storedHeroList[1]],
      ] as const) {
        await boundary.run(
          database.insert(eventHeroNpcTable).values({
            id: `hero-${key}`,
            eventId: "event-1",
            npcId: hero.npcId,
            npcName: hero.npcName,
            npcIcon: `${key}.gif`,
          }),
        );
        await boundary.run(
          database.insert(eventMapTable).values({
            id: `map-${key}`,
            heroNpcId: `hero-${key}`,
            mapId: hero.maps[0].mapId,
            mapName: hero.maps[0].mapName,
            updatedAt: now,
          }),
        );
        await boundary.run(
          database.insert(eventMapAssignmentHistoryTable).values({
            id: `assignment-${key}`,
            mapId: `map-${key}`,
            heroNpcId: `hero-${key}`,
            memberId: 1,
          }),
        );
        await boundary.run(
          database.insert(eventHeroKillTable).values({
            id: `kill-${key}`,
            heroNpcId: `hero-${key}`,
            minSpawnTimeAtKill: now,
            maxSpawnTimeAtKill: now,
          }),
        );
        await boundary.run(
          database.insert(eventKillPointTable).values({
            id: `point-${key}`,
            killId: `kill-${key}`,
            memberId: 1,
            basePoints: 10,
            points: 10,
            timeOnMapSeconds: 60,
            afkPercentage: 0,
            wasPresent: true,
          }),
        );
        await boundary.run(
          database.insert(eventRankingTable).values({
            id: `ranking-${key}`,
            eventId: "event-1",
            memberId: 1,
            heroNpcName: hero.npcName,
            totalPoints: 10,
            totalKills: 1,
            updatedAt: now,
          }),
        );
      }

      await test(boundary);
    } finally {
      await boundary.dispose();
    }
  };

  it("rolls back an event mutation when the audit insert fails and records a successful retry once", () =>
    withSeededEvent(async (boundary) => {
      const db = boundary.database;
      const mutations = makeEventLocationMutations(db, redis);

      const save = (guildId: string) =>
        boundary.run(
          mutations
            .createLocation({ id: "guild-1" }, "event-1", "hero-a", {
              name: "Sektor",
            })
            .pipe(
              Effect.provideService(EventAuditAction, {
                guildId,
                eventId: "event-1",
                actorId: 1,
                action: "createEventLocation",
              }),
            ),
        );

      await expect(save("missing-guild")).rejects.toBeInstanceOf(
        OperationError,
      );
      expect(
        await boundary.run(db.select().from(eventMapLocationTable)),
      ).toHaveLength(0);
      await save("guild-1");
      expect(
        await boundary.run(db.select().from(eventMapLocationTable)),
      ).toHaveLength(1);
      expect(await boundary.run(db.select().from(eventActionTable))).toEqual([
        expect.objectContaining({
          guildId: "guild-1",
          eventId: "event-1",
          actorId: 1,
          heroId: "hero-a",
          action: "createEventLocation",
        }),
      ]);
    }));

  it("keeps a removed map's membership boundary until its window is resolved", () =>
    withSeededEvent(async (boundary) => {
      const db = boundary.database;
      const mutations = makeEventCatalogMutations(db, redis);
      const now = new Date("2026-09-02T10:00:00.000Z");
      await boundary.run(
        db.insert(eventWindowTable).values({
          id: "active",
          heroNpcId: "hero-a",
          actorMemberId: 1,
          openedAt: now,
          minSpawnTime: now,
          maxSpawnTime: new Date(now.getTime() + 60000),
        }),
      );
      await boundary.run(
        mutations.deleteMap({ id: "guild-1" }, "event-1", "map-a", "hero-a"),
      );

      const restore = () =>
        boundary.run(
          mutations.addMap(
            { id: "guild-1" },
            "event-1",
            "hero-a",
            storedHeroList[0].maps[0],
          ),
        );

      await expect(restore()).rejects.toBeInstanceOf(InvalidRequestError);
      await boundary.run(
        db
          .update(eventWindowTable)
          .set({ closedAt: now, outcome: "CANCELLED" }),
      );
      expect((await restore()).id).toBe("map-a");
    }));

  const readHistory = (boundary: DatabaseBoundary) => {
    const { database } = boundary;

    return Promise.all([
      boundary.run(
        database
          .select({ id: eventHeroKillTable.id })
          .from(eventHeroKillTable)
          .orderBy(asc(eventHeroKillTable.id)),
      ),
      boundary.run(
        database
          .select({ id: eventKillPointTable.id })
          .from(eventKillPointTable)
          .orderBy(asc(eventKillPointTable.id)),
      ),
      boundary.run(
        database
          .select({ id: eventMapAssignmentHistoryTable.id })
          .from(eventMapAssignmentHistoryTable)
          .orderBy(asc(eventMapAssignmentHistoryTable.id)),
      ),
      boundary.run(
        database
          .select({
            heroNpcName: eventRankingTable.heroNpcName,
            totalPoints: eventRankingTable.totalPoints,
          })
          .from(eventRankingTable)
          .orderBy(asc(eventRankingTable.id)),
      ),
    ]).then(([kills, points, assignments, rankings]) => ({
      kills: kills.map(({ id }) => id),
      points: points.map(({ id }) => id),
      assignments: assignments.map(({ id }) => id),
      rankings,
    }));
  };

  const readCatalog = async (boundary: DatabaseBoundary) => {
    const { database } = boundary;

    return {
      heroes: await boundary.run(
        database
          .select({
            id: eventHeroNpcTable.id,
            npcId: eventHeroNpcTable.npcId,
            npcName: eventHeroNpcTable.npcName,
            npcIcon: eventHeroNpcTable.npcIcon,
          })
          .from(eventHeroNpcTable)
          .orderBy(asc(eventHeroNpcTable.npcName)),
      ),
      maps: await boundary.run(
        database
          .select({
            id: eventMapTable.id,
            heroNpcId: eventMapTable.heroNpcId,
            mapId: eventMapTable.mapId,
            mapName: eventMapTable.mapName,
          })
          .from(eventMapTable)
          .orderBy(asc(eventMapTable.mapId)),
      ),
    };
  };

  const updateHeroList = (
    boundary: DatabaseBoundary,
    heroNpcs: UpdateEventRequest["heroNpcs"],
  ) =>
    boundary.run(
      makeEventUpdate(
        boundary.database,
        redis,
        makeEventsCatalogRead(boundary.database, {
          getOrSetJson: () =>
            Effect.die("Mutation hydration must read durable state"),
        }),
      )({ id: "guild-1" }, "event-1", { heroNpcs }, [], managePolicy),
    );

  it("keeps hero and map identities and history when the list is resent unchanged", () =>
    withSeededEvent(async (boundary) => {
      const history = await readHistory(boundary);
      const catalog = await readCatalog(boundary);

      await updateHeroList(boundary, storedHeroList);

      expect(await readCatalog(boundary)).toEqual(catalog);
      expect(await readHistory(boundary)).toEqual(history);
    }));

  it("adds heroes and maps and renames a map without touching unrelated history", () =>
    withSeededEvent(async (boundary) => {
      const history = await readHistory(boundary);

      const updated = await updateHeroList(boundary, [
        {
          npcId: 10,
          npcName: "Kotołak",
          maps: [
            { mapId: 100, mapName: "Las Szeptów" },
            { mapId: 101, mapName: "Polana" },
          ],
        },
        storedHeroList[1],
        { npcName: "Nowy", maps: [{ mapId: 300, mapName: "Wieża" }] },
      ]);

      expect(await readHistory(boundary)).toEqual(history);

      const { heroes, maps } = await readCatalog(boundary);
      const added = heroes.find((hero) => hero.npcName === "Nowy");

      if (!added) throw new Error("Missing added hero");

      expect(heroes).toEqual([
        { id: "hero-a", npcId: 10, npcName: "Kotołak", npcIcon: "a.gif" },
        { id: "hero-b", npcId: 20, npcName: "Mietek", npcIcon: "b.gif" },
        {
          id: expect.any(String),
          npcId: null,
          npcName: "Nowy",
          npcIcon: null,
        },
      ]);
      expect(maps).toEqual([
        {
          id: "map-a",
          heroNpcId: "hero-a",
          mapId: 100,
          mapName: "Las Szeptów",
        },
        {
          id: expect.any(String),
          heroNpcId: "hero-a",
          mapId: 101,
          mapName: "Polana",
        },
        { id: "map-b", heroNpcId: "hero-b", mapId: 200, mapName: "Jaskinia" },
        {
          id: expect.any(String),
          heroNpcId: added.id,
          mapId: 300,
          mapName: "Wieża",
        },
      ]);
      expect(
        await boundary.run(
          boundary.database
            .select({
              mapId: eventMapTable.mapId,
              gapType: eventMapCoverageGapTable.gapType,
            })
            .from(eventMapCoverageGapTable)
            .innerJoin(
              eventMapTable,
              eq(eventMapTable.id, eventMapCoverageGapTable.mapId),
            ),
        ),
      ).toEqual([{ mapId: 101, gapType: "UNASSIGNED" }]);
      expect(updated.heroNpcs.map((hero) => hero.npcName)).toEqual(
        expect.arrayContaining(["Kotołak", "Mietek", "Nowy"]),
      );
    }));

  it.each([
    { name: "a hero", heroNpcs: [storedHeroList[0]] },
    {
      name: "a map",
      heroNpcs: [{ ...storedHeroList[0], maps: [] }, storedHeroList[1]],
    },
  ])(
    "rejects a list that omits $name without deleting anything",
    ({ heroNpcs }) =>
      withSeededEvent(async (boundary) => {
        const history = await readHistory(boundary);
        const catalog = await readCatalog(boundary);

        await expect(updateHeroList(boundary, heroNpcs)).rejects.toBeInstanceOf(
          InvalidRequestError,
        );

        expect(await readCatalog(boundary)).toEqual(catalog);
        expect(await readHistory(boundary)).toEqual(history);
      }),
  );

  it("retires a target without deleting its past kills, credits, assignments or rankings", () =>
    withSeededEvent(async (boundary) => {
      const history = await readHistory(boundary);
      await boundary.run(
        makeEventCatalogMutations(boundary.database, redis).deleteHero(
          { id: "guild-1" },
          "event-1",
          "hero-a",
        ),
      );
      expect(await readHistory(boundary)).toEqual(history);

      const read = makeEventsCatalogRead(boundary.database, {
        getOrSetJson: (options) => options.factory,
      });

      const current = await boundary.run(
        read.getEventMaps({ id: "guild-1" }, "event-1", [], managePolicy),
      );

      expect(current.heroNpcs.map((hero) => hero.id)).toEqual(["hero-b"]);

      const restore = (allowed: boolean) =>
        boundary.run(
          makeEventCatalogMutations(boundary.database, redis).addHero(
            { id: "guild-1" },
            "event-1",
            { npcName: "Kotołak", maps: [{ mapId: 100, mapName: "Las" }] },
            () => allowed,
          ),
        );

      await expect(restore(false)).rejects.toBeInstanceOf(
        ResourceConflictError,
      );
      const restored = await restore(true);
      expect(restored).toMatchObject({ id: "hero-a", npcId: 10 });
      expect(restored?.maps).toHaveLength(1);
      expect(await readHistory(boundary)).toEqual(history);
    }));

  it("adds kill points to rankings only while the kill still exists", () =>
    withSeededEvent(async (boundary) => {
      await boundary.run(
        boundary.database
          .delete(eventHeroKillTable)
          .where(eq(eventHeroKillTable.id, "kill-a")),
      );

      const previous = (await readHistory(boundary)).rankings.filter(
        (row) => row.heroNpcName !== "Mietek",
      );

      const store = makeEventPointsStore(boundary.database);

      const addKill = (killId: string, points = 10) =>
        boundary.run(
          store.addKillToRankings("event-1", killId, [
            {
              memberId: 1,
              points,
              trackingSeconds: 60,
              afkPercentage: 0,
              pointsModified: false,
            },
          ]),
        );

      expect(await addKill("kill-a")).toBe(false);
      expect(await addKill("kill-b")).toBe(true);
      expect((await readHistory(boundary)).rankings).toEqual([
        ...previous,
        { heroNpcName: "Mietek", totalPoints: 20 },
      ]);
      await addKill("kill-b", 0.1);
      await addKill("kill-b", 0.1);
      expect((await readHistory(boundary)).rankings.at(-1)).toEqual({
        heroNpcName: "Mietek",
        totalPoints: 20.2,
      });
    }));

  it("applies points only to the selected open window and preserves evidence, reviews and settled scores", () =>
    withSeededEvent(async (boundary) => {
      const db = boundary.database;
      const history = await readHistory(boundary);
      const now = new Date("2026-09-02T10:00:00.000Z");

      const base = {
        heroNpcId: "hero-a",
        actorMemberId: 1,
        openedAt: now,
        minSpawnTime: now,
        maxSpawnTime: new Date(now.getTime() + 60000),
      };

      await boundary.run(
        db.insert(eventWindowTable).values([
          { ...base, id: "active" },
          { ...base, id: "pending", outcome: "REVIEW" },
          { ...base, id: "done", closedAt: now, outcome: "KILL" },
        ]),
      );
      const mutations = makeEventCatalogMutations(db, redis);

      const update = (id: string, multiplier: number) =>
        boundary.run(
          mutations.updateHero({ id: "guild-1" }, "event-1", "hero-a", {
            npcName: storedHeroList[0].npcName,
            applyScoringToWindowId: id,
            guardMode: "AUTOMATIC",
            firstSpawnEligibility: "ON_MAP",
            minCharacterLevel: 90,
            rollover: "KEEP",
            firstSpawnPoints: 5,
            pointsMultiplier: multiplier,
          }),
        );

      await update("active", 3);
      await update("active", 4);

      for (const id of ["done", "pending", "replaced"])
        await expect(update(id, 6)).rejects.toBeInstanceOf(
          ResourceConflictError,
        );

      const rows = await boundary.run(
        db
          .select({
            id: eventWindowTable.id,
            config: eventScoringRevisionTable.config,
          })
          .from(eventWindowTable)
          .leftJoin(
            eventScoringRevisionTable,
            eq(
              eventScoringRevisionTable.id,
              eventWindowTable.scoringRevisionId,
            ),
          )
          .orderBy(eventWindowTable.id),
      );

      expect(rows).toMatchObject([
        {
          id: "active",
          config: {
            multiplier: 4,
            fixed: 5,
            guardMode: "ASSIGNED",
            firstSpawnEligibility: "ASSIGNED",
            minCharacterLevel: null,
            rollover: "CLEAR",
          },
        },
        { id: "done", config: null },
        {
          id: "pending",
          config: { multiplier: 1, fixed: null, guardMode: "ASSIGNED" },
        },
      ]);
      expect(
        await boundary.run(
          db
            .select()
            .from(eventHeroNpcTable)
            .where(eq(eventHeroNpcTable.id, "hero-a")),
        ),
      ).toMatchObject([{ guardMode: "AUTOMATIC", pointsMultiplier: 4 }]);
      expect(await readHistory(boundary)).toEqual(history);
    }));

  it("applies event-wide scoring to unchanged visible windows only and rejects stale previews atomically", () =>
    withSeededEvent(async (boundary) => {
      const db = boundary.database;
      const now = new Date("2026-09-02T10:00:00Z");
      await boundary.run(
        db.insert(eventWindowTable).values(
          ["a", "b"].map((key) => ({
            id: key,
            heroNpcId: "hero-" + key,
            actorMemberId: 1,
            openedAt: now,
            minSpawnTime: now,
            maxSpawnTime: new Date(now.getTime() + 60000),
          })),
        ),
      );

      const update = makeEventUpdate(
        db,
        redis,
        makeEventsCatalogRead(db, {
          getOrSetJson: (options) => options.factory,
        }),
      );

      const save = (ids: string[]) =>
        boundary.run(
          update(
            { id: "guild-1" },
            "event-1",
            { scoringMode: "ADVANCED", applyScoringToWindowIds: ids },
            [],
            managePolicy,
          ),
        );

      await expect(save(["a", "stale"])).rejects.toBeInstanceOf(
        InvalidRequestError,
      );
      expect(
        await boundary.run(db.select().from(eventScoringRevisionTable)),
      ).toEqual([]);
      await save(["b"]);

      const rows = await boundary.run(
        db
          .select({
            id: eventWindowTable.id,
            config: eventScoringRevisionTable.config,
          })
          .from(eventWindowTable)
          .innerJoin(
            eventScoringRevisionTable,
            eq(
              eventScoringRevisionTable.id,
              eventWindowTable.scoringRevisionId,
            ),
          )
          .orderBy(eventWindowTable.id),
      );

      expect(rows).toMatchObject([
        { id: "a", config: { scoringMode: "SIMPLE" } },
        { id: "b", config: { scoringMode: "ADVANCED" } },
      ]);
    }));

  const renameHero = (boundary: DatabaseBoundary, npcName: string) =>
    boundary.run(
      makeEventCatalogMutations(boundary.database, redis).updateHero(
        { id: "guild-1" },
        "event-1",
        "hero-a",
        { npcName },
      ),
    );

  it("moves rankings with a renamed hero and credits later kills to the new name", () =>
    withSeededEvent(async (boundary) => {
      await renameHero(boundary, "Kotołak Wielki");

      await boundary.run(
        makeEventPointsStore(boundary.database).addKillToRankings(
          "event-1",
          "kill-a",
          [
            {
              memberId: 1,
              points: 5,
              trackingSeconds: 60,
              afkPercentage: 0,
              pointsModified: false,
            },
          ],
        ),
      );

      expect((await readHistory(boundary)).rankings).toEqual([
        { heroNpcName: "Kotołak Wielki", totalPoints: 15 },
        { heroNpcName: "Mietek", totalPoints: 10 },
      ]);
    }));

  it.each([
    { name: "another hero", npcName: "Mietek", orphan: false },
    { name: "leftover rankings", npcName: "Kotołak Wielki", orphan: true },
  ])(
    "rejects renaming onto a name used by $name without changing anything",
    ({ npcName, orphan }) =>
      withSeededEvent(async (boundary) => {
        if (orphan)
          await boundary.run(
            boundary.database.insert(eventRankingTable).values({
              id: "ranking-orphan",
              eventId: "event-1",
              memberId: 1,
              heroNpcName: npcName,
              totalPoints: 3,
              totalKills: 1,
              updatedAt: new Date("2026-09-02T10:00:00.000Z"),
            }),
          );

        const history = await readHistory(boundary);
        const catalog = await readCatalog(boundary);

        await expect(renameHero(boundary, npcName)).rejects.toBeInstanceOf(
          ResourceConflictError,
        );

        expect(await readCatalog(boundary)).toEqual(catalog);
        expect(await readHistory(boundary)).toEqual(history);
      }),
  );

  it("rejects adding a hero under a name left on rankings without picking them up", () =>
    withSeededEvent(async (boundary) => {
      await boundary.run(
        boundary.database.insert(eventRankingTable).values({
          id: "ranking-orphan",
          eventId: "event-1",
          memberId: 1,
          heroNpcName: "Usunięty",
          totalPoints: 3,
          totalKills: 1,
          updatedAt: new Date("2026-09-02T10:00:00.000Z"),
        }),
      );

      const history = await readHistory(boundary);
      const catalog = await readCatalog(boundary);

      await expect(
        boundary.run(
          makeEventCatalogMutations(boundary.database, redis).addHero(
            { id: "guild-1" },
            "event-1",
            { npcId: 30, npcName: "Usunięty" },
          ),
        ),
      ).rejects.toBeInstanceOf(ResourceConflictError);

      expect(await readCatalog(boundary)).toEqual(catalog);
      expect(await readHistory(boundary)).toEqual(history);
    }));
});
