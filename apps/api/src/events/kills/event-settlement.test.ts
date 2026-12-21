import { seedWinningFight } from "./event-winning-fight.fixture.js";
import { makeEventVerification } from "./event-evidence-verification.js";
import { makeEventRespawnCommands } from "../respawn/event-respawn-commands.js";
import { makeEventTimersPort } from "../respawn/event-timers.port.js";
import { makeEventTimerStore } from "../respawn/event-timer.repository.js";
import { makeRedisLockManager } from "#src/redis/redlock";
import { timerTable } from "#src/database/drizzle/timer.schema";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import { snapshotOpenWindows } from "./event-scoring-revision.js";
import {
  InvalidRequestError,
  ResourceConflictError,
} from "@lootlog/protocol/http/errors";
import { MessagingError } from "@lootlog/messaging";
import { makeEventSettlementDispatcher } from "./event-settlement-outbox.js";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { eventSettlementOutboxTable } from "#src/database/drizzle/event-settlement-outbox.schema";
import { makeEventPointRecalculation } from "./event-point-recalculation.js";
import { it, expect, setSystemTime } from "bun:test";
import { Effect } from "effect";
import { and, eq } from "drizzle-orm";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../../test/organization-fixtures.js";
import {
  eventTable,
  eventScoringRevisionTable,
  eventHeroNpcTable,
  eventMapTable,
  eventPresenceLogTable,
  eventWindowTable,
  eventKillPointTable,
  eventHeroKillTable,
  eventRespawnWindowSummaryTable,
  eventRankingTable,
  eventPointsEditHistoryTable,
  eventMapAssignmentHistoryTable,
  eventMapToMemberTable,
} from "#src/database/drizzle/event.schema";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { makeEventEmitter } from "../event-emitter.js";
import { makeEventReadCache } from "../catalog/event-read-cache.service.js";
import { makeEventSummary } from "../monitoring/event-summary.service.js";
import { makeEventSummaryStore } from "../monitoring/event-summary.repository.js";
import { makeEventRankingRead } from "../ranking/event-ranking-read.js";
import { makeEventPoints } from "./event-points.service.js";
import { makeEventPointsStore } from "./event-points.repository.js";
import { makeEventHeroKillRecording } from "./event-hero-kill-recording.js";
import { makeEventKillPoints } from "./event-kill-points.js";
import { makeEventKillStore } from "./event-kill.repository.js";

const at = (seconds: number) => new Date(Date.UTC(2026, 1, 1) + seconds * 1000);

function services(db: Parameters<typeof makeEventKillStore>[0]) {
  const emitter = makeEventEmitter({ publish: () => Effect.void });

  const cache = makeEventReadCache({
    invalidateScopes: () => Effect.void,
    getOrSetJson: (options) => options.factory,
  });

  const points = makeEventPoints(makeEventPointsStore(db), emitter, cache);
  const store = makeEventSummaryStore(db);

  const record = makeEventHeroKillRecording(
    makeEventKillStore(db),
    Effect.void,
    cache,
    points,
    makeEventKillPoints(points),
    {
      closeAllGapsForHero: () => Effect.void,
      openUnassignedGap: () => Effect.succeed(true),
    },
    makeEventSummary(store),
  );

  return { record, cache, points };
}

it.each(["ASSIGNED", "ON_MAP", "ONLINE_ON_WORLD"] as const)(
  "limits %s first-spawn credit to the first kill despite repeated manual marking",
  async (firstSpawnEligibility) => {
    const { database: db, run, dispose } = await createDatabaseBoundary();

    try {
      const { record, cache, points: service } = services(db);
      await run(
        Effect.gen(function* () {
          yield* db.insert(guildTable).values(createGuildFixture());
          yield* db
            .insert(memberTable)
            .values([
              createMemberFixture({ globalUserId: "account-1" }),
              createMemberFixture({ id: 2, userId: "second" }),
            ]);

          const [event] = yield* db
            .insert(eventTable)
            .values({
              id: "e",
              guildId: "guild-1",
              world: "Aldous",
              name: "Event",
              updatedAt: at(0),
            })
            .returning();

          const [hero] = yield* db
            .insert(eventHeroNpcTable)
            .values({
              id: "t",
              eventId: "e",
              npcName: "Hero",
              rollover: "KEEP",
              firstSpawnEligibility,
              firstSpawnPoints: 5,
            })
            .returning();

          if (!event || !hero) throw new Error("Missing target");
          yield* db.insert(eventMapTable).values({
            id: "map",
            mapName: "Map",
            mapId: 1,
            heroNpcId: hero.id,
            createdAt: at(0),
            updatedAt: at(0),
          });
          yield* db.insert(eventMapAssignmentHistoryTable).values(
            [1, 2].map((memberId) => ({
              id: String(memberId),
              mapId: "map",
              heroNpcId: hero.id,
              memberId,
              assignedAt: at(memberId === 1 ? -300 : 100),
            })),
          );
          yield* db.insert(eventPresenceLogTable).values({
            id: "presence",
            memberId: 2,
            mapId: "map",
            eligible: true,
            isAfk: false,
            startedAt: at(90),
            endedAt: null,
          });

          if (firstSpawnEligibility === "ASSIGNED")
            yield* db.insert(eventPresenceLogTable).values({
              id: "pre-cutover",
              memberId: 1,
              mapId: "map",
              isAfk: false,
              startedAt: at(80),
              endedAt: at(90),
              sessionId: null,
              eligible: false,
            });

          if (firstSpawnEligibility === "ONLINE_ON_WORLD") {
            yield* db.insert(memberTable).values(
              createMemberFixture({
                id: 3,
                userId: "third",
                globalUserId: null,
              }),
            );
            yield* db.insert(eventMapAssignmentHistoryTable).values({
              id: "third",
              mapId: "map",
              heroNpcId: hero.id,
              memberId: 3,
              assignedAt: at(70),
              unassignedAt: at(105),
            });
          }

          for (const time of [100, 200]) {
            const windowId = String(time);
            yield* db.insert(eventWindowTable).values({
              id: windowId,
              heroNpcId: hero.id,
              isFirst: true,
              actorMemberId: 1,
              openedAt: at(time - 20),
              minSpawnTime: at(time - 15),
              maxSpawnTime: at(time + 10),
            });

            const kill = yield* record(
              event.guildId,
              hero,
              event,
              {
                memberId: 1,
                killedAt: at(time),
                previousMinSpawnTime: null,
                previousMaxSpawnTime: null,
                minSpawnTime: at(time),
                maxSpawnTime: at(time),
                windowOpenedAt: null,
              },
              true,
              { windowId },
            );

            if (!kill) throw new Error("Missing settlement");

            if (firstSpawnEligibility === "ASSIGNED" && time === 100)
              expect(
                yield* db.select().from(eventRespawnWindowSummaryTable),
              ).toMatchObject([{ totalCoverageSeconds: 15 }]);

            if (firstSpawnEligibility === "ONLINE_ON_WORLD" && time === 100) {
              expect(yield* db.select().from(eventKillPointTable)).toEqual([]);

              const recalculate = makeEventPointRecalculation(
                db,
                { invalidateScopes: () => Effect.void },
                { recalculate: service.recalculateEventPoints },
              );

              yield* recalculate(
                {
                  guild: { id: event.guildId },
                  roles: [],
                  accessPolicy: createAccessPolicy({
                    capabilities: [Capability.ADMIN],
                  }),
                },
                event.id,
                {},
                {
                  killId: kill.id,
                  userId: "manager",
                  memberId: 3,
                  reason: "Confirmed attendance",
                  from: at(92).toISOString(),
                  to: at(99).toISOString(),
                },
              );

              const verify = makeEventVerification(
                db,
                service,
                cache,
                (query) => {
                  expect(query).toEqual({
                    world: "Aldous",
                    at: at(time).getTime(),
                    userIds: ["account-1"],
                  });

                  return Effect.succeed(["account-1"]);
                },
              );

              yield* verify();
              yield* verify();
              expect(
                yield* db
                  .select()
                  .from(eventRankingTable)
                  .orderBy(eventRankingTable.memberId),
              ).toMatchObject([
                { memberId: 1, totalPoints: 5, totalKills: 1 },
                {
                  memberId: 3,
                  totalPoints: 5,
                  totalKills: 1,
                  totalTimeSeconds: 7,
                },
              ]);
            }

            if (time === 200) {
              const stored = yield* makeEventPointsStore(
                db,
              ).findKillPointsForEvent(event.id, { killId: kill.id });

              expect(stored.map((p) => p.killId)).toEqual([kill.id, kill.id]);
            }

            const points = yield* db
              .select()
              .from(eventKillPointTable)
              .where(eq(eventKillPointTable.killId, kill.id))
              .orderBy(eventKillPointTable.memberId);

            expect(points).toMatchObject(
              time === 100
                ? [
                    {
                      memberId: firstSpawnEligibility === "ON_MAP" ? 2 : 1,
                      points: 5,
                    },
                    ...(firstSpawnEligibility === "ONLINE_ON_WORLD"
                      ? [{ memberId: 3, points: 5, trackingDurationSeconds: 7 }]
                      : []),
                  ]
                : [
                    { memberId: 1, points: 1 },
                    { memberId: 2, points: 1 },
                  ],
            );
          }

          expect(
            yield* db.select().from(eventScoringRevisionTable),
          ).toHaveLength(1);
          expect(yield* db.select().from(eventPresenceLogTable)).toMatchObject([
            { id: "presence", endedAt: null },
          ]);
        }),
      );
    } finally {
      await dispose();
    }
  },
);

it("settles eligible active time once through maximum, replays compact evidence after cleanup and scopes ranking by effective end", async () => {
  const { database: db, run, dispose } = await createDatabaseBoundary();

  try {
    const { record, cache, points } = services(db);

    await run(
      Effect.gen(function* () {
        yield* db.insert(guildTable).values(createGuildFixture());
        yield* db
          .insert(memberTable)
          .values([
            createMemberFixture(),
            createMemberFixture({ id: 2, userId: "second" }),
          ]);

        const [event] = yield* db
          .insert(eventTable)
          .values({
            id: "e",
            guildId: "guild-1",
            world: "Aldous",
            name: "Event",
            updatedAt: at(0),
          })
          .returning();

        const [hero] = yield* db
          .insert(eventHeroNpcTable)
          .values({
            id: "t",
            eventId: "e",
            npcName: "Titan",
            guardMode: "AUTOMATIC",
            pointsMultiplier: 2,
          })
          .returning();

        if (!hero || !event) throw new Error("Missing target");
        yield* db.insert(eventMapTable).values(
          ["a", "b"].map((id, index) => ({
            id,
            heroNpcId: "t",
            mapId: index + 1,
            mapName: id,
            createdAt: at(0),
            updatedAt: at(0),
          })),
        );
        yield* db.insert(eventWindowTable).values({
          id: "w",
          heroNpcId: "t",
          openedAt: at(0),
          minSpawnTime: at(10),
          maxSpawnTime: at(100),
          actorMemberId: 1,
        });
        yield* db.insert(eventPresenceLogTable).values([
          {
            id: "previous-period",
            characterId: 11,
            mapId: "a",
            memberId: 1,
            isAfk: false,
            eligible: true,
            startedAt: at(-100),
            endedAt: at(-30),
          },
          {
            id: "one",
            characterId: 11,
            mapId: "a",
            memberId: 1,
            isAfk: false,
            eligible: true,
            startedAt: at(0),
            endedAt: at(40),
          },
          {
            id: "two",
            characterId: 22,
            mapId: "b",
            memberId: 1,
            isAfk: false,
            eligible: true,
            startedAt: at(30),
            endedAt: at(60),
          },
          {
            id: "afk",
            mapId: "a",
            memberId: 1,
            isAfk: true,
            eligible: true,
            startedAt: at(40),
            endedAt: at(90),
          },
          {
            id: "late",
            mapId: "a",
            memberId: 1,
            isAfk: false,
            eligible: true,
            startedAt: at(90),
            endedAt: at(110),
          },
          {
            id: "hidden",
            mapId: "b",
            memberId: 2,
            isAfk: false,
            eligible: false,
            startedAt: at(0),
            endedAt: at(100),
          },
        ]);

        const timer = {
          memberId: 1,
          killedAt: at(110),
          previousMinSpawnTime: at(10),
          previousMaxSpawnTime: at(100),
          windowOpenedAt: at(0),
          minSpawnTime: at(160),
          maxSpawnTime: at(260),
        };

        yield* record(event.guildId, hero, event, timer);
        yield* record(event.guildId, hero, event, timer);
        expect(yield* db.select().from(eventHeroKillTable)).toMatchObject([
          { scoringEvidence: { peaks: { "1": [2, 2] } } },
        ]);
        expect(
          yield* db.select().from(eventRespawnWindowSummaryTable),
        ).toMatchObject([{ totalCoverageSeconds: 70 }]);
        expect(yield* db.select().from(eventKillPointTable)).toMatchObject([
          {
            memberId: 1,
            trackingDurationSeconds: 60,
            timeOnMapSeconds: 90,
            points: 2,
          },
        ]);
        expect(yield* db.select().from(eventRankingTable)).toMatchObject([
          { memberId: 1, totalKills: 1, totalPoints: 2, totalTimeSeconds: 60 },
        ]);
        expect(yield* db.select().from(eventWindowTable)).toHaveLength(2);
        expect(
          (yield* db.select().from(eventPresenceLogTable))
            .map((log) => log.id)
            .sort(),
        ).toEqual(["late", "previous-period"]);
        yield* db
          .update(eventKillPointTable)
          .set({ manualAdjustmentPoints: 0.25 });
        yield* db
          .update(eventHeroNpcTable)
          .set({ guardMode: "ACTIVE_ASSIGNED", firstSpawnPoints: 25 })
          .where(eq(eventHeroNpcTable.id, hero.id));
        yield* snapshotOpenWindows(db, event.id);
        expect(yield* db.select().from(eventScoringRevisionTable)).toHaveLength(
          2,
        );

        const [nextTarget] = yield* db
          .update(eventHeroNpcTable)
          .set({
            pointsMultiplier: 3,
            firstSpawnPoints: null,
            guardMode: "AUTOMATIC",
            rollover: "KEEP",
          })
          .where(eq(eventHeroNpcTable.id, hero.id))
          .returning();

        if (!nextTarget) throw new Error("Missing target");

        const recalculate = makeEventPointRecalculation(
          db,
          {
            invalidateScopes: () => Effect.void,
          },
          { recalculate: points.recalculateEventPoints },
        );

        const caller = {
          guild: { id: event.guildId },
          roles: [],
          accessPolicy: createAccessPolicy({
            capabilities: [Capability.ADMIN],
          }),
        };

        const preview = yield* recalculate(caller, event.id, {
          heroId: hero.id,
          preview: "true",
        });

        expect(preview).toMatchObject({
          changes: [{ memberId: 1, before: 2, after: 3.25 }],
        });
        expect(yield* db.select().from(eventRankingTable)).toMatchObject([
          { totalPoints: 2 },
        ]);

        if (!("previewId" in preview)) throw new Error("Missing preview");
        yield* recalculate(caller, event.id, {
          heroId: hero.id,
          previewId: preview.previewId,
        });
        expect(
          yield* Effect.flip(
            recalculate(caller, event.id, {
              heroId: hero.id,
              previewId: preview.previewId,
            }),
          ),
        ).toBeInstanceOf(ResourceConflictError);

        expect(yield* db.select().from(eventRankingTable)).toMatchObject([
          { totalPoints: 3.25, totalTimeSeconds: 60 },
        ]);
        const ranking = makeEventRankingRead(db, cache);
        expect(
          yield* ranking.getRanking(event.guildId, event.id, {
            from: at(100).toISOString(),
            to: at(110).toISOString(),
          }),
        ).toMatchObject([{ totalPoints: 3.25, totalTimeSeconds: 60 }]);
        expect(
          yield* ranking.getRanking(event.guildId, event.id, {
            to: at(100).toISOString(),
          }),
        ).toEqual([]);
        yield* db.insert(eventHeroKillTable).values({
          id: "historical",
          heroNpcId: hero.id,
          minSpawnTimeAtKill: at(-90),
          maxSpawnTimeAtKill: at(-25),
          killedAt: at(-30),
        });
        yield* db.insert(eventPresenceLogTable).values({
          id: "historical-overlap",
          mapId: "a",
          memberId: 2,
          isAfk: false,
          startedAt: at(-60),
          endedAt: at(20),
        });
        yield* db.insert(eventWindowTable).values({
          id: "review",
          heroNpcId: "t",
          openedAt: at(110),
          minSpawnTime: at(111),
          maxSpawnTime: at(140),
          outcome: "REVIEW",
          actorMemberId: 1,
        });
        yield* db.insert(eventPresenceLogTable).values({
          id: "review-log",
          mapId: "a",
          memberId: 2,
          eligible: true,
          isAfk: false,
          startedAt: at(111),
          endedAt: at(140),
        });
        yield* db.insert(eventMapToMemberTable).values({ A: "a", B: 1 });
        yield* db.insert(eventMapAssignmentHistoryTable).values({
          id: "history",
          mapId: "a",
          memberId: 1,
          heroNpcId: hero.id,
          assignedAt: at(135),
        });
        yield* db.insert(eventPresenceLogTable).values([
          {
            id: "other-map",
            mapId: "b",
            memberId: 1,
            eligible: true,
            isAfk: false,
            startedAt: at(160),
            endedAt: at(180),
          },
          {
            id: "assigned",
            mapId: "a",
            memberId: 1,
            eligible: true,
            isAfk: false,
            startedAt: at(180),
            endedAt: at(190),
          },
        ]);
        yield* record(
          event.guildId,
          nextTarget,
          event,
          { ...timer, windowOpenedAt: at(110), killedAt: at(220) },
          true,
          { outcome: "EFFORT" },
        );
        expect(yield* db.select().from(eventRankingTable)).toMatchObject([
          { totalKills: 1, totalTimeSeconds: 70, totalPoints: 5.25 },
        ]);
        expect(
          (yield* db.select().from(eventPresenceLogTable))
            .map((log) => log.id)
            .sort(),
        ).toEqual(["historical-overlap", "previous-period", "review-log"]);
        expect(yield* db.select().from(eventMapToMemberTable)).toEqual([]);
        expect(
          yield* db.select().from(eventSettlementOutboxTable),
        ).toHaveLength(2);

        let unavailable = true;

        const dispatch = makeEventSettlementDispatcher(db, {
          publish: () =>
            unavailable
              ? Effect.fail(
                  new MessagingError({
                    operation: "publish",
                    message: "offline",
                    cause: null,
                  }),
                )
              : Effect.void,
        });

        yield* dispatch();
        expect(
          yield* db.select().from(eventSettlementOutboxTable),
        ).toHaveLength(2);
        unavailable = false;
        yield* dispatch();
        expect(
          yield* db.select().from(eventSettlementOutboxTable),
        ).toHaveLength(0);

        const [settlement] = yield* db
          .select()
          .from(eventHeroKillTable)
          .where(eq(eventHeroKillTable.outcome, "EFFORT"));

        if (!settlement) throw new Error("Missing effort settlement");

        const [leader] = yield* db
          .update(eventRankingTable)
          .set({ totalPoints: 6.25, manualAdjustmentPoints: 1 })
          .returning();

        if (!leader) throw new Error("Missing ranking");
        yield* db.insert(eventPointsEditHistoryTable).values({
          id: "manual",
          rankingId: leader.id,
          previousPoints: 5.25,
          newPoints: 6.25,
          editType: "RANKING",
          editedByUserId: "manager",
        });
        yield* db.insert(eventKillPointTable).values({
          id: "pending",
          killId: "historical",
          memberId: 1,
          basePoints: 20,
          points: 20,
          timeOnMapSeconds: 35,
          afkPercentage: 100,
          wasPresent: false,
          trackingDurationSeconds: 35,
          confirmationDeadlineAt: at(-10),
        });
        yield* recalculate(
          caller,
          event.id,
          {},
          {
            killId: settlement.id,
            memberId: 2,
            userId: "manager",
            from: at(185).toISOString(),
            to: at(215).toISOString(),
            reason: "Confirmed shift",
          },
        );
        expect(
          yield* db
            .select()
            .from(eventRankingTable)
            .where(eq(eventRankingTable.memberId, 2)),
        ).toMatchObject([
          { totalKills: 0, totalTimeSeconds: 30, totalPoints: 2 },
        ]);

        expect(
          yield* db
            .select()
            .from(eventRankingTable)
            .where(eq(eventRankingTable.memberId, 1)),
        ).toMatchObject([
          {
            totalKills: 1,
            totalTimeSeconds: 70,
            totalPoints: 6.25,
            manualAdjustmentPoints: 1,
            pointsModified: true,
          },
        ]);
        expect(
          yield* db
            .select()
            .from(eventKillPointTable)
            .where(eq(eventKillPointTable.id, "pending")),
        ).toMatchObject([{ points: 20, confirmedAt: null }]);

        const [kill] = yield* db
          .select()
          .from(eventHeroKillTable)
          .where(
            and(
              eq(eventHeroKillTable.outcome, "KILL"),
              eq(eventHeroKillTable.heroNpcId, hero.id),
              eq(eventHeroKillTable.killedAt, at(110)),
            ),
          );

        if (!kill) throw new Error("Missing kill");
        yield* db
          .update(eventHeroNpcTable)
          .set({
            scoringRules: {
              version: 1,
              timezone: "Europe/Warsaw",
              hardCapPoints: 10,
              minTrackingPercentForBonuses: 0,
              rules: [
                {
                  id: "finder",
                  conditions: [
                    { type: "BOOLEAN", factor: "confirmedFinder", value: true },
                  ],
                  action: { type: "SET_BASE", points: 2 },
                },
              ],
            },
          })
          .where(eq(eventHeroNpcTable.id, hero.id));

        expect(
          yield* Effect.flip(recalculate(caller, event.id, {})),
        ).toBeInstanceOf(InvalidRequestError);

        const entire = yield* recalculate(caller, event.id, {
          preview: "true",
        });

        if (!("previewId" in entire))
          throw new Error("Missing full event preview");
        yield* recalculate(caller, event.id, { previewId: entire.previewId });

        const correction = {
          killId: kill.id,
          memberId: 1,
          userId: "manager",
          reason: "Confirmed report",
        };

        yield* recalculate(
          caller,
          event.id,
          {},
          { ...correction, evidence: { confirmedFinder: true } },
        );

        const corrected = () =>
          db
            .select()
            .from(eventKillPointTable)
            .where(eq(eventKillPointTable.killId, kill.id));

        expect(yield* corrected()).toMatchObject([
          { points: 6.25, trackingDurationSeconds: 60 },
        ]);
        yield* recalculate(
          caller,
          event.id,
          {},
          { ...correction, evidence: { confirmedFinder: null } },
        );
        expect(yield* corrected()).toMatchObject([
          { points: 0.25, trackingDurationSeconds: 60 },
        ]);
      }),
    );
  } finally {
    await dispose();
  }
});

it("commits review and replacement together, deduplicates replay and resolves the older window independently", async () => {
  const { database: db, run, dispose } = await createDatabaseBoundary();

  try {
    const { record } = services(db);
    await run(
      Effect.gen(function* () {
        yield* db.insert(guildTable).values(createGuildFixture());
        yield* db.insert(memberTable).values(createMemberFixture());

        const [event] = yield* db
          .insert(eventTable)
          .values({
            id: "e",
            guildId: "guild-1",
            world: "Aldous",
            name: "Event",
            updatedAt: at(0),
          })
          .returning();

        const [hero] = yield* db
          .insert(eventHeroNpcTable)
          .values({
            id: "t",
            eventId: "e",
            npcName: "Hero",
            lateToleranceMinutes: 1,
            firstSpawnPoints: 5,
          })
          .returning();

        if (!event || !hero) throw new Error("Missing target");
        yield* db.insert(eventWindowTable).values({
          id: "previous",
          heroNpcId: hero.id,
          actorMemberId: 1,
          openedAt: at(0),
          minSpawnTime: at(10),
          maxSpawnTime: at(100),
        });

        const timer = {
          memberId: 1,
          killedAt: at(161),
          previousMinSpawnTime: at(10),
          previousMaxSpawnTime: at(100),
          minSpawnTime: at(180),
          maxSpawnTime: at(300),
          windowOpenedAt: at(0),
        };

        const windows = () =>
          db.select().from(eventWindowTable).orderBy(eventWindowTable.openedAt);

        const failed = yield* Effect.exit(
          record(event.guildId, hero, event, {
            ...timer,
            memberId: Number.MAX_SAFE_INTEGER,
          }),
        );

        expect(failed._tag).toBe("Failure");
        expect(yield* windows()).toMatchObject([
          { id: "previous", outcome: null, closedAt: null },
        ]);
        expect(
          yield* db.select().from(eventSettlementOutboxTable),
        ).toHaveLength(0);
        yield* record(event.guildId, hero, event, timer);
        yield* record(event.guildId, hero, event, timer);

        const next = {
          openedAt: at(161),
          minSpawnTime: at(180),
          maxSpawnTime: at(300),
          outcome: null,
          closedAt: null,
        };

        expect(yield* windows()).toMatchObject([
          { id: "previous", outcome: "REVIEW", closedAt: null },
          next,
        ]);
        expect(
          yield* db.select().from(eventSettlementOutboxTable),
        ).toHaveLength(1);
        expect(yield* db.select().from(eventHeroKillTable)).toHaveLength(0);
        yield* record(event.guildId, hero, event, timer, true, {
          windowId: "previous",
          outcome: "EFFORT",
          reason: "No observed kill",
          resolvedBy: 1,
        });
        expect(yield* windows()).toMatchObject([
          { id: "previous", outcome: "EFFORT", closedAt: at(161) },
          next,
        ]);
        expect(yield* db.select().from(eventHeroKillTable)).toMatchObject([
          { outcome: "EFFORT", maxSpawnTimeAtKill: at(100) },
        ]);
        yield* db.insert(eventMapTable).values({
          id: "map",
          mapName: "Map",
          mapId: 1,
          heroNpcId: hero.id,
          createdAt: at(161),
          updatedAt: at(161),
        });
        yield* db.insert(eventMapAssignmentHistoryTable).values({
          id: "signup",
          mapId: "map",
          heroNpcId: hero.id,
          memberId: 1,
          assignedAt: at(165),
        });
        yield* record(event.guildId, hero, event, {
          ...timer,
          windowOpenedAt: at(161),
          previousMinSpawnTime: at(180),
          previousMaxSpawnTime: at(300),
          killedAt: at(200),
          minSpawnTime: at(220),
          maxSpawnTime: at(340),
        });
        expect(yield* db.select().from(eventKillPointTable)).toMatchObject([
          { memberId: 1, points: 1 },
        ]);
      }),
    );
  } finally {
    await dispose();
  }
});

it("commits manual scoring, shared timer edits and replacement together, publishing only after success", async () => {
  const { database: db, run, dispose } = await createDatabaseBoundary();

  try {
    const { record } = services(db);
    let lockAvailable = false;
    let competingWindow = false;
    const publications: string[] = [];

    const publisher = {
      publish: (key: string) =>
        Effect.sync(() => {
          publications.push(key);
        }),
    };

    const redis = {
      invalidateScopes: () =>
        Effect.sync(() => {
          publications.push("invalidate");
        }),
    };

    const timers = makeEventTimersPort({
      store: makeEventTimerStore(db),
      redis,
      amqp: publisher,
      locks: makeRedisLockManager(
        { eval: () => Effect.succeed(lockAvailable ? 1 : 0) },
        { retryCount: 0 },
      ),
    });

    const commands = makeEventRespawnCommands(db, redis, timers, publisher, {
      record: ({ event, hero, timer, settlement }) =>
        Effect.gen(function* () {
          yield* record(
            event.guildId,
            hero,
            event,
            {
              memberId: timer.createdById,
              minSpawnTime: timer.minSpawnTime,
              maxSpawnTime: timer.maxSpawnTime,
              windowOpenedAt: timer.windowOpenedAt,
              previousMinSpawnTime: timer.minSpawnTime,
              previousMaxSpawnTime: timer.maxSpawnTime,
            },
            true,
            settlement,
          );

          if (competingWindow)
            yield* db.insert(eventWindowTable).values({
              id: "competing",
              actorMemberId: 1,
              openedAt: at(110),
              heroNpcId: hero.id,
              minSpawnTime: at(120),
              maxSpawnTime: at(170),
            });
        }),
    });

    const guild = { id: "guild-1" };
    await run(
      Effect.gen(function* () {
        yield* db.insert(guildTable).values(createGuildFixture());
        yield* db.insert(memberTable).values(createMemberFixture());
        yield* db.insert(eventTable).values({
          id: "e",
          guildId: guild.id,
          world: "Aldous",
          name: "Event",
          updatedAt: at(0),
        });
        yield* db
          .insert(eventHeroNpcTable)
          .values({ id: "t", eventId: "e", npcId: 7, npcName: "Hero" });
        yield* db.insert(eventMapTable).values({
          id: "map",
          mapName: "Map",
          mapId: 1,
          heroNpcId: "t",
          createdAt: at(0),
          updatedAt: at(0),
        });
        yield* db.insert(eventMapAssignmentHistoryTable).values({
          id: "signup",
          mapId: "map",
          heroNpcId: "t",
          memberId: 1,
          assignedAt: at(0),
        });

        const open = () =>
          commands.open(
            guild,
            "e",
            "t",
            {
              minSpawnTime: at(10).toISOString(),
              maxSpawnTime: at(100).toISOString(),
              updateSharedTimer: true,
            },
            1,
            () => true,
          );

        expect((yield* Effect.exit(open()))._tag).toBe("Failure");
        expect(yield* db.select().from(eventWindowTable)).toHaveLength(0);
        expect(yield* db.select().from(timerTable)).toHaveLength(0);
        expect(publications).toEqual([]);
        lockAvailable = true;
        yield* open();
        const [original] = yield* db.select().from(eventWindowTable);

        if (!original) throw new Error("Missing window");
        publications.length = 0;

        const close = (minimum = 140) =>
          commands.close(
            guild,
            "e",
            "t",
            {
              windowId: original.id,
              reason: "Confirmed kill",
              killedAt: at(80).toISOString(),
              updateSharedTimer: true,
              createNewWindow: true,
              newMinSpawnTime: at(minimum).toISOString(),
              newMaxSpawnTime: at(180).toISOString(),
            },
            1,
          );

        expect(
          yield* Effect.flip(
            commands.close(
              guild,
              "e",
              "t",
              {
                windowId: original.id,
                effortOnly: true,
                reason: "Missed",
                killedAt: at(60).toISOString(),
              },
              1,
            ),
          ),
        ).toBeInstanceOf(InvalidRequestError);
        expect((yield* Effect.exit(close(79)))._tag).toBe("Failure");
        expect(yield* db.select().from(eventWindowTable)).toEqual([original]);
        expect(publications).toEqual([]);

        competingWindow = true;
        expect((yield* Effect.exit(close()))._tag).toBe("Failure");
        expect(yield* db.select().from(eventWindowTable)).toEqual([original]);
        expect(yield* db.select().from(timerTable)).toMatchObject([
          { maxSpawnTime: at(100) },
        ]);
        expect(yield* db.select().from(eventRankingTable)).toHaveLength(0);
        expect(yield* db.select().from(eventHeroKillTable)).toHaveLength(0);
        expect(
          yield* db.select().from(eventSettlementOutboxTable),
        ).toHaveLength(0);
        expect(publications).toEqual([]);

        competingWindow = false;
        yield* db.update(timerTable).set({ maxSpawnTime: at(111) });
        expect((yield* Effect.exit(close()))._tag).toBe("Failure");
        expect(yield* db.select().from(eventWindowTable)).toEqual([original]);
        expect(yield* db.select().from(timerTable)).toMatchObject([
          { maxSpawnTime: at(111) },
        ]);
        expect(publications).toEqual([]);
        yield* db.update(timerTable).set({ maxSpawnTime: at(100) });
        yield* close();
        expect(
          yield* db
            .select()
            .from(eventWindowTable)
            .orderBy(eventWindowTable.minSpawnTime),
        ).toMatchObject([
          { id: original.id, closedAt: at(80), outcome: "KILL" },
          { closedAt: null, minSpawnTime: at(140), maxSpawnTime: at(180) },
        ]);
        expect(yield* db.select().from(timerTable)).toHaveLength(0);
        expect(yield* db.select().from(eventRankingTable)).toMatchObject([
          { memberId: 1, totalKills: 1, totalPoints: 1 },
        ]);
        expect(
          yield* db.select().from(eventSettlementOutboxTable),
        ).toHaveLength(1);
        expect(publications).toContain(RabbitRoutingKey.GUILDS_TIMERS_DELETE);
        expect(publications).toContain(
          RabbitRoutingKey.EVENT_RESPAWN_WINDOW_OPENED,
        );
      }),
    );
  } finally {
    await dispose();
  }
});

it("does not mistake assignment alone for guarding without a fight slot", async () => {
  const { database: db, run, dispose } = await createDatabaseBoundary();

  try {
    const { record, cache, points } = services(db);
    await run(
      Effect.gen(function* () {
        const guildId = "guild-1",
          world = "Aldous";

        yield* db.insert(guildTable).values(createGuildFixture());
        yield* db.insert(memberTable).values(
          [1, 2, 3].map((id) =>
            createMemberFixture({
              id,
              userId: "member-" + id,
              globalUserId: id === 1 ? "user" : "account-" + id,
            }),
          ),
        );

        const [event] = yield* db
          .insert(eventTable)
          .values({
            id: "e",
            guildId,
            world,
            name: "Event",
            startsAt: at(50),
            updatedAt: at(0),
          })
          .returning();

        const [target] = yield* db
          .insert(eventHeroNpcTable)
          .values({ id: "t", eventId: "e", npcName: "Hero", npcId: 88 })
          .returning();

        if (!event || !target) throw new Error("Missing target");
        yield* db.insert(eventMapTable).values({
          id: "map",
          mapName: "Map",
          mapId: 1,
          heroNpcId: target.id,
          createdAt: at(0),
          updatedAt: at(0),
        });
        yield* db.insert(eventMapAssignmentHistoryTable).values(
          [1, 2, 3].map((memberId) => ({
            id: String(memberId),
            mapId: "map",
            heroNpcId: target.id,
            memberId,
            assignedAt: at(0),
          })),
        );
        yield* db.insert(eventPresenceLogTable).values({
          id: "guard",
          mapId: "map",
          memberId: 2,
          eligible: true,
          isAfk: false,
          startedAt: at(30),
        });
        yield* seedWinningFight(db, guildId, world, at(80));
        yield* record(guildId, target, event, {
          memberId: 1,
          previousMinSpawnTime: at(10),
          previousMaxSpawnTime: at(100),
          killedAt: at(80),
          windowOpenedAt: at(0),
          minSpawnTime: at(100),
          maxSpawnTime: at(180),
        });
        yield* makeEventVerification(db, points, cache, () =>
          Effect.die("Not an online check"),
        )();
        const [kill] = yield* db.select().from(eventHeroKillTable);
        expect(kill?.minSpawnTimeAtKill).toEqual(at(50));
        expect(kill?.scoringEvidence).toEqual(
          expect.objectContaining({
            confirmations: {
              "1": { winningFight: true, guardedWithoutFight: false },
              "2": { winningFight: false, guardedWithoutFight: true },
            },
          }),
        );
      }),
    );
  } finally {
    await dispose();
  }
});

it("clips elapsed effort and coverage to the target map membership in the settled window", async () => {
  const { database: db, run, dispose } = await createDatabaseBoundary();

  try {
    const { record } = services(db);
    await run(
      Effect.gen(function* () {
        const guildId = "guild-1",
          world = "Aldous";

        yield* db.insert(guildTable).values(createGuildFixture());
        yield* db.insert(memberTable).values(createMemberFixture());

        const [event] = yield* db
          .insert(eventTable)
          .values({ id: "e", guildId, world, name: "Event", updatedAt: at(0) })
          .returning();

        const [target] = yield* db
          .insert(eventHeroNpcTable)
          .values({
            id: "t",
            eventId: "e",
            npcName: "Hero",
            guardMode: "AUTOMATIC",
          })
          .returning();

        if (!event || !target) throw new Error("Missing target");

        const maps = [
          { id: "retired", createdAt: at(0), retiredAt: at(40) },
          { id: "new", createdAt: at(60), retiredAt: null },
          { id: "future", createdAt: at(110), retiredAt: null },
        ];

        yield* db.insert(eventMapTable).values(
          maps.map((map, index) => ({
            ...map,
            mapName: map.id,
            mapId: index + 1,
            heroNpcId: target.id,
            updatedAt: map.createdAt,
          })),
        );
        yield* db.insert(eventPresenceLogTable).values(
          maps.map(({ id }) => ({
            id,
            mapId: id,
            memberId: 1,
            eligible: true,
            isAfk: false,
            startedAt: at(0),
            endedAt: at(90),
          })),
        );
        yield* record(guildId, target, event, {
          memberId: 1,
          previousMinSpawnTime: at(10),
          previousMaxSpawnTime: at(100),
          killedAt: at(105),
          windowOpenedAt: at(0),
          minSpawnTime: at(120),
          maxSpawnTime: at(180),
        });
        expect(yield* db.select().from(eventKillPointTable)).toMatchObject([
          { trackingDurationSeconds: 60, timeOnMapSeconds: 60 },
        ]);
        expect(
          yield* db.select().from(eventRespawnWindowSummaryTable),
        ).toMatchObject([
          { totalCoverageSeconds: 60, coveragePercentage: 85.71 },
        ]);
        expect(yield* db.select().from(eventHeroKillTable)).toMatchObject([
          {
            scoringEvidence: {
              intervals: [
                [1, 0, 30000],
                [1, 50000, 80000],
              ],
            },
          },
        ]);
      }),
    );
  } finally {
    await dispose();
  }
});

it("backs off a persistent Activity outage and retains unverified attendance when automatic checks stop", async () => {
  const { database: db, run, dispose } = await createDatabaseBoundary();

  try {
    const { cache, points } = services(db);
    const now = at(600);
    setSystemTime(now);
    await run(
      Effect.gen(function* () {
        yield* db.insert(guildTable).values(createGuildFixture());
        yield* db
          .insert(memberTable)
          .values(createMemberFixture({ globalUserId: "account" }));
        yield* db.insert(eventTable).values({
          id: "e",
          guildId: "guild-1",
          world: "Aldous",
          name: "Event",
          updatedAt: at(0),
        });
        yield* db
          .insert(eventHeroNpcTable)
          .values({ id: "t", eventId: "e", npcName: "Hero" });

        const evidence = {
          version: 1,
          isFirst: true,
          intervals: [[1, 0, 5000]],
          pendingOnline: { "1": [5, 0, true, 0] },
        };

        yield* db.insert(eventHeroKillTable).values({
          id: "pending",
          heroNpcId: "t",
          minSpawnTimeAtKill: at(50),
          maxSpawnTimeAtKill: at(90),
          killedAt: at(55),
          verificationDueAt: at(300),
          scoringEvidence: evidence,
        });

        let previousDelay = 0;

        for (let attempt = 1; attempt <= 4; attempt++) {
          const verify = makeEventVerification(db, points, cache, () =>
            Effect.fail(new Error("Activity unavailable")),
          );

          yield* verify();
          const [row] = yield* db.select().from(eventHeroKillTable);
          expect(row?.scoringEvidence).toMatchObject(evidence);

          if (attempt === 4) {
            expect(row?.verificationDueAt).toBeNull();
          } else {
            if (!row?.verificationDueAt) throw new Error("Missing retry");
            const delay = row.verificationDueAt.getTime() - Date.now();
            expect(delay).toBeGreaterThan(previousDelay);
            previousDelay = delay;
            setSystemTime(row.verificationDueAt);
          }
        }

        expect(yield* db.select().from(eventKillPointTable)).toEqual([]);
      }),
    );
  } finally {
    setSystemTime();
    await dispose();
  }
});
