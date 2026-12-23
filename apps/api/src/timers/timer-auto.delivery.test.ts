import { afterEach, beforeEach, expect, it, setSystemTime } from "bun:test";
import { Deferred, Effect, Fiber, Queue } from "effect";
import { MessagingError } from "@lootlog/messaging";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import { Capability } from "@lootlog/schema/permissions";
import { selectAccessibleGuilds } from "#src/members/member-access-query";
import {
  eventHeroNpcTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import {
  timerHistoryEntryTable,
  timerTable,
} from "#src/database/drizzle/timer.schema";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import { buildTimerKey } from "./timer-key.js";
import { getEventHeroSyntheticNpcId } from "@lootlog/domain/npc-identity";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../test/organization-fixtures.js";
import { makeAutoTimer } from "./timer-auto.data-layer.js";
import { singleFlightLocks } from "./timer-auto.fixtures.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

it("limits independent Organization writes to three, settles delivery pairs, and preserves ordered partial results and deduplication", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const { database } = boundary;
    const guildIds = ["a", "b", "c", "d", "e", "excluded", "hidden"];
    const targetIds = guildIds.slice(0, 5);
    const now = new Date(fixedNow);
    await boundary.run(
      database.insert(guildTable).values(
        guildIds.map((id) =>
          createGuildFixture({
            id,
            name: id,
            ownerId: id === "hidden" ? "other" : "discord",
          }),
        ),
      ),
    );
    await boundary.run(
      database.insert(memberTable).values(
        guildIds.map((guildId, index) =>
          createMemberFixture({
            id: index + 1,
            guildId,
            userId: "discord",
            globalUserId: "user",
          }),
        ),
      ),
    );
    await boundary.run(
      database.insert(userCharactersLootlogSettingsTable).values({
        userId: "discord",
        accountId: "1",
        characterId: "2",
        catchingGuildIds: [...targetIds, "hidden"],
        updatedAt: now,
      }),
    );

    const accessible = await boundary.run(
      selectAccessibleGuilds(database, "discord", [
        Capability.LOOTLOG_TIMERS_WRITE,
      ]),
    );

    const expectedOrder = accessible
      .map(({ guild }) => guild.id)
      .filter((id) => targetIds.includes(id));

    const failedGuildId = expectedOrder[0];

    if (!failedGuildId) throw new Error("Missing target Organization");

    await boundary.run(
      Effect.gen(function* () {
        const started = yield* Queue.unbounded<string>();
        const releases = new Map<string, Deferred.Deferred<void>>();
        const notificationsStarted = new Map<string, Deferred.Deferred<void>>();

        for (const guildId of targetIds) {
          releases.set(guildId, yield* Deferred.make<void>());
          notificationsStarted.set(guildId, yield* Deferred.make<void>());
        }

        const cache = new Map<string, string>();
        const publications: Array<{ guildId: string; routingKey: string }> = [];
        let active = 0;
        let peak = 0;

        const create = makeAutoTimer(database, {
          closeKilledNpcGatherings: () => Effect.void,
          get: (key) => Effect.sync(() => cache.get(key) ?? null),
          set: (key, value) => Effect.sync(() => cache.set(key, value)),
          locks: singleFlightLocks(),
          invalidateList: () => Effect.void,
          publishHeroRun: () => Effect.void,
          publishHeroSighting: () => Effect.void,
          signalEventHeroChecks: Effect.void,
          withLock: (key, operation) =>
            Effect.gen(function* () {
              const guildId = key.split(":")[2];
              const release = guildId ? releases.get(guildId) : undefined;

              if (!guildId || !release)
                return yield* Effect.die("Unexpected timer lock");
              active += 1;
              peak = Math.max(peak, active);

              return yield* Effect.gen(function* () {
                yield* Queue.offer(started, guildId);
                yield* Deferred.await(release);

                if (guildId === failedGuildId)
                  return yield* Effect.fail("Organization write unavailable");

                return yield* operation;
              }).pipe(
                Effect.ensuring(
                  Effect.sync(() => {
                    active -= 1;
                  }),
                ),
              );
            }),
          publish: (routingKey, payload) =>
            Effect.gen(function* () {
              if (!("guildId" in payload) || !payload.guildId)
                return yield* Effect.die("Unexpected timer publication");
              const ready = notificationsStarted.get(payload.guildId);

              if (!ready) return yield* Effect.die("Unexpected Organization");
              publications.push({ guildId: payload.guildId, routingKey });

              if (routingKey === RabbitRoutingKey.GUILDS_TIMERS_UPDATE) {
                yield* Deferred.await(ready);
              } else {
                yield* Deferred.succeed(ready, undefined);
              }
            }),
        });

        const request = {
          respBaseSeconds: 60,
          world: "world",
          npc: {
            id: 300,
            name: "Hero",
            location: "Map",
            lvl: 100,
            wt: 85,
            icon: "hero.png",
            type: 2,
          },
          accountId: "1",
          characterId: "2",
        };

        const operation = create(
          { discordId: "discord", userId: "user" },
          request,
        );

        const fiber = yield* operation.pipe(Effect.forkScoped);
        const first = yield* Queue.take(started);
        const second = yield* Queue.take(started);
        const third = yield* Queue.take(started);
        expect([first, second, third]).toEqual(expectedOrder.slice(0, 3));
        expect(active).toBe(3);

        const release = (guildId: string) => {
          const gate = releases.get(guildId);

          if (!gate) return Effect.die("Missing release");

          return Deferred.succeed(gate, undefined);
        };

        yield* release(third);
        const fourth = yield* Queue.take(started);
        expect(fourth).toBe(expectedOrder[3]!);
        yield* release(fourth);
        const fifth = yield* Queue.take(started);
        expect(fifth).toBe(expectedOrder[4]!);
        yield* release(fifth);
        yield* release(second);
        yield* release(first);
        const result = yield* Fiber.join(fiber);
        const acceptedIds = expectedOrder.filter((id) => id !== failedGuildId);
        expect(result.submittedGuilds.map(({ guildId }) => guildId)).toEqual(
          acceptedIds,
        );
        expect(result.rejectedGuilds).toEqual([
          {
            guildId: "excluded",
            guildName: "excluded",
            reason: "NOT_ON_CATCHING_WHITELIST",
          },
          {
            guildId: failedGuildId,
            guildName: failedGuildId,
            reason: "TIMER_CREATE_FAILED",
          },
        ]);
        expect(peak).toBe(3);
        expect(publications).toHaveLength(acceptedIds.length * 2);
        expect(
          (yield* database.select().from(timerTable))
            .map(({ guildId }) => guildId)
            .sort(),
        ).toEqual([...acceptedIds].sort());
        expect(yield* operation).toEqual(result);
        expect(publications).toHaveLength(acceptedIds.length * 2);
        expect(
          yield* database.select().from(timerHistoryEntryTable),
        ).toHaveLength(acceptedIds.length);
      }).pipe(Effect.scoped, Effect.timeout("10 seconds")),
    );
  } finally {
    await boundary.dispose();
  }
});

it.each([false, true])(
  "settles synthetic timer deletion before releasing dedup or publishing its replacement (realtime failure: %s)",
  async (failRealtime) => {
    const boundary = await createDatabaseBoundary();

    try {
      const { database } = boundary;
      const guild = createGuildFixture();

      const member = createMemberFixture({
        userId: guild.ownerId,
        globalUserId: "user",
      });

      const now = new Date(fixedNow);
      const syntheticNpcId = getEventHeroSyntheticNpcId("hero");
      await boundary.run(database.insert(guildTable).values(guild));
      await boundary.run(database.insert(memberTable).values(member));
      await boundary.run(
        database.insert(userCharactersLootlogSettingsTable).values({
          userId: member.userId,
          accountId: "1",
          characterId: "2",
          catchingGuildIds: [guild.id],
          updatedAt: now,
        }),
      );
      await boundary.run(
        database.insert(eventTable).values({
          id: "event",
          guildId: guild.id,
          name: "Event",
          world: "world",
          updatedAt: now,
        }),
      );
      await boundary.run(
        database.insert(eventHeroNpcTable).values({
          id: "hero",
          eventId: "event",
          npcName: "Hero",
        }),
      );
      await boundary.run(
        database.insert(timerTable).values({
          guildId: guild.id,
          world: "world",
          npcId: syntheticNpcId,
          timerKey: buildTimerKey(syntheticNpcId, "Hero"),
          createdById: member.id,
          npc: { id: syntheticNpcId, name: "Hero", lvl: 100, type: "HERO" },
          minSpawnTime: now,
          maxSpawnTime: new Date(now.getTime() + 60_000),
          updatedAt: now,
        }),
      );

      await boundary.run(
        Effect.gen(function* () {
          const started = yield* Queue.unbounded<string>();
          const notificationStarted = yield* Deferred.make<void>();
          const releaseNotification = yield* Deferred.make<void>();
          const publications: string[] = [];
          let dedupReleased = false;

          const create = makeAutoTimer(database, {
            closeKilledNpcGatherings: () => Effect.void,
            get: () => Effect.succeed(null),
            set: () => Effect.void,
            withLock: (_key, operation) => operation,
            locks: singleFlightLocks(() => {
              dedupReleased = true;
            }),
            invalidateList: () => Effect.void,
            publishHeroRun: () => Effect.void,
            publishHeroSighting: () => Effect.void,
            signalEventHeroChecks: Effect.void,
            publish: (routingKey) =>
              Effect.gen(function* () {
                publications.push(routingKey);
                yield* Queue.offer(started, routingKey);

                if (routingKey === RabbitRoutingKey.GUILDS_TIMERS_DELETE) {
                  if (failRealtime)
                    return yield* new MessagingError({
                      operation: "publish",
                      message: "Realtime delivery unavailable",
                      cause: undefined,
                    });
                  yield* Deferred.await(notificationStarted);
                }

                if (
                  routingKey === RabbitRoutingKey.NOTIFICATIONS_TIMER_DELETED
                ) {
                  yield* Deferred.succeed(notificationStarted, undefined);
                  yield* Deferred.await(releaseNotification);
                }
              }),
          });

          const fiber = yield* create(
            { discordId: member.userId, userId: "user" },
            {
              respBaseSeconds: 60,
              world: "world",
              npc: {
                id: 300,
                name: "Hero",
                location: "Map",
                lvl: 100,
                wt: 85,
                icon: "hero.png",
                type: 2,
              },
              accountId: "1",
              characterId: "2",
            },
          ).pipe(Effect.result, Effect.forkScoped);

          expect(yield* Queue.take(started)).toBe(
            RabbitRoutingKey.GUILDS_TIMERS_DELETE,
          );
          expect(yield* Queue.take(started)).toBe(
            RabbitRoutingKey.NOTIFICATIONS_TIMER_DELETED,
          );
          expect(dedupReleased).toBe(false);
          expect(publications).toHaveLength(2);
          yield* Deferred.succeed(releaseNotification, undefined);
          const result = yield* Fiber.join(fiber);
          expect(result._tag).toBe(failRealtime ? "Failure" : "Success");
          expect(dedupReleased).toBe(true);
          expect(publications).toEqual([
            RabbitRoutingKey.GUILDS_TIMERS_DELETE,
            RabbitRoutingKey.NOTIFICATIONS_TIMER_DELETED,
            ...(failRealtime
              ? []
              : [
                  RabbitRoutingKey.GUILDS_TIMERS_UPDATE,
                  RabbitRoutingKey.NOTIFICATIONS_TIMER_UPDATED,
                ]),
          ]);
          const timers = yield* database.select().from(timerTable);
          expect(timers.map(({ npcId }) => npcId)).toEqual([300]);
          expect(
            yield* database.select().from(timerHistoryEntryTable),
          ).toHaveLength(1);
        }).pipe(Effect.scoped, Effect.timeout("10 seconds")),
      );
    } finally {
      await boundary.dispose();
    }
  },
);
