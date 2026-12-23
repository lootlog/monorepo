import { makeEventActivityStore } from "./event-activity.repository.js";
import { makeActivityReport } from "./event-activity.service.js";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { eq } from "drizzle-orm";
import { makeEventReadCache } from "#src/events/catalog/event-read-cache.service";
import { afterEach, describe, expect, it, setSystemTime } from "bun:test";
import { Effect } from "effect";
import { Capability } from "@lootlog/schema/permissions";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import {
  eventHeroKillTable,
  eventKillPointTable,
  eventRespawnWindowSummaryTable,
  eventWindowTable,
  eventHeroNpcTable,
  eventMapAssignmentHistoryTable,
  eventMapTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import {
  guildTable,
  memberTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import {
  itemSnapshotTable,
  lootItemTable,
  lootNpcTable,
  lootTable,
  npcSnapshotTable,
  organizationLootRecordTable,
} from "#src/database/drizzle/loot.schema";
import { makeEventAnalyticsStore } from "#src/events/analytics/event-analytics.repository";
import { makeEventAnalytics } from "#src/events/analytics/event-analytics.service";
import { makeLootPersistence } from "#src/loots/loot.repository";
import { makeLootsOperations } from "#src/loots/loots.operations";
import { makeLootQueryOperations } from "#src/loots/query/loot-query.operations";
import { makeLootQueryPersistence } from "#src/loots/query/loot-query.repository";
import { createOrganizationLootRecordFixture } from "../../../test/loot-fixtures.js";

const eventStart = new Date("2026-06-01T00:00:00.000Z");

const eventEnd = new Date("2026-06-02T00:00:00.000Z");

const minute = (value: number) =>
  new Date(eventStart.getTime() + value * 60_000);

const millisecond = (value: Date, offset: number) =>
  new Date(value.getTime() + offset);

afterEach(() => {
  setSystemTime();
});

describe("event analytics summary", () => {
  it("attributes visible loots and counts maps assigned during spawn windows at their exact bounds", async () => {
    const boundary = await createDatabaseBoundary();

    try {
      const { database, run } = boundary;
      const now = eventStart;

      const [guild] = await run(
        database
          .insert(guildTable)
          .values([
            {
              id: "analytics",
              name: "Analytics",
              ownerId: "owner",
              updatedAt: now,
            },
            { id: "other", name: "Other", ownerId: "owner", updatedAt: now },
          ])
          .returning(),
      );

      if (!guild) throw new Error("Expected Organization");

      const [midLevelHeroes] = await run(
        database
          .insert(roleTable)
          .values({
            id: "mid-heroes",
            guildId: guild.id,
            name: "Mid heroes",
            permissions: [
              Capability.LOOTLOG_LOOTS_READ,
              Capability.LOOTLOG_LOOTS_HEROES_READ,
            ],
            lvlRangeFrom: 0,
            lvlRangeTo: 150,
            updatedAt: now,
          })
          .returning(),
      );

      if (!midLevelHeroes) throw new Error("Expected role");

      await run(
        database.insert(memberTable).values([
          { id: 1, userId: "a", guildId: guild.id, name: "A", updatedAt: now },
          { id: 2, userId: "b", guildId: guild.id, name: "B", updatedAt: now },
        ]),
      );
      await run(
        database.insert(eventTable).values({
          id: "event",
          guildId: guild.id,
          name: "Event",
          world: "world",
          startsAt: eventStart,
          endsAt: eventEnd,
          updatedAt: now,
        }),
      );
      await run(
        database.insert(eventHeroNpcTable).values([
          {
            id: "patryk",
            eventId: "event",
            npcName: "Mroczny Patryk",
            npcType: "HERO",
            npcLvl: 90,
          },
          {
            id: "zlodziej",
            eventId: "event",
            npcName: "Złodziej",
            npcType: "HERO",
            npcLvl: 200,
          },
          { id: "absent", eventId: "event", npcName: "Nieobecny" },
        ]),
      );
      await run(
        database.insert(eventMapTable).values(
          ["m1", "m2", "m3", "m4"].map((id, index) => ({
            id,
            heroNpcId: index < 2 ? "patryk" : "zlodziej",
            mapId: index,
            mapName: id,
            updatedAt: now,
          })),
        ),
      );

      await run(
        database.insert(eventHeroKillTable).values([
          {
            id: "window",
            heroNpcId: "patryk",
            minSpawnTimeAtKill: minute(10),
            killedAt: minute(24),
            maxSpawnTimeAtKill: minute(20),
          },
          {
            id: "inverted",
            heroNpcId: "zlodziej",
            minSpawnTimeAtKill: minute(50),
            killedAt: minute(40),
            maxSpawnTimeAtKill: minute(40),
          },
          {
            id: "instant",
            heroNpcId: "patryk",
            minSpawnTimeAtKill: minute(60),
            killedAt: minute(60),
            maxSpawnTimeAtKill: minute(60),
          },
        ]),
      );

      const assignment = (
        id: string,
        memberId: number,
        mapId: string,
        assignedAt: Date,
        unassignedAt: Date | null,
      ) => ({
        id,
        memberId,
        mapId,
        heroNpcId: mapId === "m1" || mapId === "m2" ? "patryk" : "zlodziej",
        assignedAt,
        unassignedAt,
      });

      await run(
        database
          .insert(eventMapAssignmentHistoryTable)
          .values([
            assignment("ends-at-min-spawn", 1, "m1", minute(0), minute(10)),
            assignment("starts-after-max", 2, "m1", minute(22), minute(23)),
            assignment("starts-at-max", 1, "m2", minute(20), minute(30)),
            assignment(
              "ends-before-min-spawn",
              2,
              "m3",
              minute(0),
              millisecond(minute(10), -1),
            ),
            assignment(
              "open-after-kill",
              2,
              "m4",
              millisecond(minute(20), 1),
              null,
            ),
            assignment(
              "ends-inside-inverted",
              2,
              "m3",
              minute(35),
              millisecond(minute(50), -1),
            ),
            assignment("spans-inverted", 1, "m1", minute(30), minute(50)),
            assignment("instant", 1, "m2", minute(60), minute(60)),
          ]),
      );

      await run(
        database.insert(npcSnapshotTable).values([
          {
            id: 1,
            npcId: 1,
            name: "Mroczny Patryk",
            type: "HERO",
            lvl: 90,
            gameVersion: "pl",
          },
          {
            id: 2,
            npcId: 2,
            name: "Mroczny Patryk",
            type: "HERO",
            lvl: 90,
            gameVersion: "pl",
          },
          {
            id: 3,
            npcId: 3,
            name: "mroczny patryk",
            type: "HERO",
            lvl: 90,
            gameVersion: "pl",
          },
          {
            id: 4,
            npcId: 4,
            name: "Złodziej",
            type: "HERO",
            lvl: 200,
            gameVersion: "pl",
          },
          {
            id: 6,
            npcId: 6,
            name: "Mroczny Patryk",
            type: "HERO",
            lvl: 91,
            gameVersion: "pl",
          },
          {
            id: 5,
            npcId: 5,
            name: "Kompan",
            type: "COMMON",
            lvl: 80,
            gameVersion: "pl",
          },
        ]),
      );
      await run(
        database.insert(itemSnapshotTable).values(
          (["UNIQUE", "HEROIC", "LEGENDARY", "UPGRADED", null] as const).map(
            (rarity, index) => ({
              id: index + 1,
              itemId: index + 1,
              statsHash: `item-${index + 1}`,
              name: `Item ${index + 1}`,
              icon: "",
              rarity,
              statRaw: "",
              statsSnapshot: {},
              gameVersion: "pl" as const,
            }),
          ),
        ),
      );

      const loots = [
        { npcs: [1], items: [1, 2, 3, 4], createdAt: eventStart },
        { npcs: [1, 2], items: [3], createdAt: minute(24) },
        { npcs: [1, 3], items: [1], createdAt: eventEnd },
        { npcs: [1, 5], items: [2, 5] },
        { npcs: [4], items: [1] },
        { npcs: [1], items: [1], createdAt: millisecond(eventEnd, 1) },
        { npcs: [1], items: [1], archived: true },
        { npcs: [1], items: [1], guildId: "other" },
        { npcs: [1], items: [1], world: "elsewhere" },
        { npcs: [5], items: [1] },
        { npcs: [6], items: [3] },
      ];

      await run(
        database.insert(lootTable).values(
          loots.map((loot, index) => ({
            id: index + 1,
            uniqueId: `loot-${index + 1}`,
            world: loot.world ?? "world",
            gameVersion: "pl" as const,
            source: "FIGHT" as const,
            location: "Map",
            createdAt: loot.createdAt ?? minute(90),
            updatedAt: now,
          })),
        ),
      );
      await run(
        database.insert(lootNpcTable).values(
          loots.flatMap((loot, index) =>
            loot.npcs.map((npcSnapshotId) => ({
              lootId: index + 1,
              npcSnapshotId,
            })),
          ),
        ),
      );
      await run(
        database.insert(lootItemTable).values(
          loots.flatMap((loot, index) =>
            loot.items.map((itemSnapshotId, item) => ({
              lootId: index + 1,
              itemSnapshotId,
              hid: `hid-${index + 1}-${item}`,
            })),
          ),
        ),
      );
      await run(
        database.insert(organizationLootRecordTable).values(
          loots.map((loot, index) =>
            createOrganizationLootRecordFixture({
              lootId: index + 1,
              guildId: loot.guildId ?? guild.id,
              lootWorld: loot.world ?? "world",
              lootCreatedAt: loot.createdAt ?? minute(90),
              archivedAt: loot.archived ? now : null,
              updatedAt: now,
            }),
          ),
        ),
      );

      const analytics = makeEventAnalytics(
        makeEventAnalyticsStore(database),
        makeEventReadCache({
          getOrSetJson: (options) => options.factory,
          invalidateScopes: () => Effect.void,
        }),
        makeLootsOperations({
          signalDrawAnnouncements: Effect.void,
          persistence: makeLootPersistence(database),
          query: makeLootQueryOperations(makeLootQueryPersistence(database)),
          redis: {
            invalidateScopes: () => Effect.void,
            getOrSetJson: (options) => options.factory,
          },
        }),
      );

      const ownerPolicy = createAccessPolicy({
        capabilities: [Capability.OWNER],
      });

      const first = await run(
        analytics.listLoots(guild, "event", [], ownerPolicy, {
          heroId: "patryk",
          limit: 2,
        }),
      );

      expect(first.items.map((item) => item.id)).toEqual([4, 3]);

      const next = await run(
        analytics.listLoots(guild, "event", [], ownerPolicy, {
          heroId: "patryk",
          limit: 2,
          cursor: first.nextCursor ?? undefined,
        }),
      );

      expect(next.items.map((item) => item.id)).toEqual([2, 1]);
      expect(next.nextCursor).toBeNull();

      const match = await run(
        analytics.listLoots(guild, "event", [], ownerPolicy, {
          heroId: "patryk",
          killId: "window",
        }),
      );

      expect(match.items.map((item) => item.id)).toEqual([2]);
      await expect(
        run(
          analytics.listLoots(
            guild,
            "event",
            [midLevelHeroes],
            createAccessPolicy({
              capabilities: [Capability.LOOTLOG_LOOTS_READ],
            }),
            { killId: "inverted" },
          ),
        ),
      ).rejects.toThrow("Kill not found");

      const owner = await run(
        analytics.getAnalytics(guild, "event", [Capability.OWNER], []),
      );

      expect(owner.loot).toEqual({
        totalLoots: 5,
        rarityTotals: { unique: 3, heroic: 2, legendary: 2 },
        heroBreakdown: [
          {
            heroNpcId: "patryk",
            npcName: "Mroczny Patryk",
            npcIcon: null,
            totalLoots: 4,
            rarityTotals: { unique: 2, heroic: 2, legendary: 2 },
          },
          {
            heroNpcId: "zlodziej",
            npcName: "Złodziej",
            npcIcon: null,
            totalLoots: 1,
            rarityTotals: { unique: 1, heroic: 0, legendary: 0 },
          },
          {
            heroNpcId: "absent",
            npcName: "Nieobecny",
            npcIcon: null,
            totalLoots: 0,
            rarityTotals: { unique: 0, heroic: 0, legendary: 0 },
          },
        ],
      });

      const member = await run(
        analytics.getAnalytics(
          guild,
          "event",
          [Capability.LOOTLOG_LOOTS_READ],
          [midLevelHeroes],
        ),
      );

      expect(member.overview).toMatchObject({
        totalLoots: 4,
        rarityTotals: { unique: 2, heroic: 2, legendary: 2 },
      });
      expect(
        Object.fromEntries(
          member.loot.heroBreakdown.map(({ heroNpcId, totalLoots }) => [
            heroNpcId,
            totalLoots,
          ]),
        ),
      ).toEqual({ patryk: 4, absent: 0 });
      expect(member.event).toMatchObject({ heroCount: 2, mapCount: 2 });
      expect(JSON.stringify(member)).not.toContain("Złodziej");

      expect(owner.overview.avgMapsPerSpawnWindow).toBe(1.33);
      expect(owner.leaders.mostFlexible).toEqual({
        winner: {
          member: { id: 1, name: "A", avatar: null, userId: "a" },
          primaryValue: 2,
          secondaryValue: 1.5,
        },
        candidateCount: 2,
        tiedWinnerCount: 1,
      });
      expect(
        owner.heroes.find((hero) => hero.heroNpcId === "patryk")?.totalKills,
      ).toBe(2);

      setSystemTime(minute(100));

      const running = await run(
        analytics.getAnalytics(guild, "event", [Capability.OWNER], []),
      );

      setSystemTime();
      expect(running.leaders.longestDuty?.winner).toMatchObject({
        member: { id: 2 },
        primaryValue: 106 * 60,
      });

      await run(
        database
          .update(eventHeroKillTable)
          .set({
            scoringEvidence: {
              version: 1,
              isFirst: false,
              maxSimultaneousMaps: 1,
              peaks: { "1": [1, 2] },
              intervals: [[1, 0, 600000]],
              confirmations: {
                "1": { confirmedFinder: true, winningFight: false },
              },
            },
          })
          .where(eq(eventHeroKillTable.id, "window")),
      );
      await run(
        database.insert(eventKillPointTable).values({
          id: "point",
          killId: "window",
          memberId: 1,
          basePoints: 0,
          points: 1,
          trackingDurationSeconds: 600,
          timeOnMapSeconds: 500,
          afkPercentage: 10,
          wasPresent: true,
          mapPresenceData: [{ mapId: "m1" }],
        }),
      );
      await run(
        database
          .update(eventMapAssignmentHistoryTable)
          .set({ acceptedRelief: true })
          .where(eq(eventMapAssignmentHistoryTable.id, "ends-at-min-spawn")),
      );
      await run(
        database.insert(eventRespawnWindowSummaryTable).values({
          id: "summary",
          heroNpcId: "patryk",
          killId: "window",
          minSpawnTime: minute(10),
          maxSpawnTime: minute(20),
          windowOpenedAt: minute(10),
          windowClosedAt: minute(20),
          totalWindowSeconds: 600,
          totalCoverageSeconds: 450,
          totalUnassignedSeconds: 150,
          totalUncoveredSeconds: 0,
          coveragePercentage: 75,
          memberStats: [],
          mapStats: [
            {
              mapId: "m1",
              mapName: "Map",
              coverageSeconds: 450,
              activeMsByHour: [450000],
            },
          ],
          gapsTimeline: [
            { mapId: "m1", gapType: "UNASSIGNED", durationSeconds: 150 },
          ],
        }),
      );
      await run(
        database.insert(eventWindowTable).values([
          {
            id: "review",
            heroNpcId: "patryk",
            actorMemberId: 1,
            openedAt: minute(40),
            minSpawnTime: minute(40),
            maxSpawnTime: minute(50),
            outcome: "REVIEW",
            reason: "review reason",
          },
          {
            id: "reset",
            heroNpcId: "patryk",
            actorMemberId: 1,
            openedAt: minute(30),
            minSpawnTime: minute(30),
            maxSpawnTime: minute(40),
            closedAt: minute(35),
            outcome: "CANCELLED",
          },
          {
            id: "other",
            heroNpcId: "zlodziej",
            actorMemberId: 2,
            openedAt: minute(41),
            minSpawnTime: minute(41),
            maxSpawnTime: minute(51),
            outcome: "REVIEW",
          },
        ]),
      );

      const activity = makeActivityReport(
        makeEventAnalyticsStore(database),
        makeEventActivityStore(database),
        makeEventReadCache({
          getOrSetJson: (options) => options.factory,
          invalidateScopes: () => Effect.void,
        }),
      );

      const caller = {
        guild,
        roles: [midLevelHeroes],
        accessPolicy: createAccessPolicy({
          capabilities: [Capability.LOOTLOG_EVENTS_READ],
        }),
      };

      const report = await run(
        activity.getEventActivityReport(caller, "event", {
          from: minute(0).toISOString(),
          to: minute(60).toISOString(),
        }),
      );

      expect(report.targets.map((row) => row.heroId).sort()).toEqual([
        "absent",
        "patryk",
      ]);
      expect(
        report.targets.find((row) => row.heroId === "patryk"),
      ).toMatchObject({
        kills: 1,
        unresolved: 1,
        cancelled: 1,
        peakMaps: 1,
        peakSamples: 1,
      });
      expect(report.hours).toEqual([
        { weekday: 0, hour: 2, activeSeconds: 450, availableSeconds: 600 },
      ]);
      expect(report.maps[0]).toMatchObject({
        gaps: 1,
        worstKillId: "window",
        unassignedSeconds: 150,
      });
      expect(report.members).toHaveLength(1);
      expect(report.members[0]).toMatchObject({
        memberId: 1,
        nightShifts: 1,
        mostMaps: 1,
        mostCharacters: 2,
        peakSamples: 1,
        fights: 0,
        fightSamples: 1,
        finds: 1,
        reliefs: 1,
        activeSeconds: 450,
        creditedSeconds: 600,
      });

      const page = await run(
        activity.listEventWindowHistory(caller, "event", { limit: 1 }),
      );

      expect(page.items[0]?.id).toBe("review");
      expect(page.items[0]).not.toHaveProperty("reason");

      if (!page.nextCursor) throw new Error("Missing cancelled window");

      const secondPage = await run(
        activity.listEventWindowHistory(caller, "event", {
          limit: 1,
          cursor: page.nextCursor,
        }),
      );

      expect(secondPage.items.map((item) => item.id)).toEqual(["reset"]);
      expect(secondPage.nextCursor).toBeNull();
    } finally {
      await boundary.dispose();
    }
  });
});
