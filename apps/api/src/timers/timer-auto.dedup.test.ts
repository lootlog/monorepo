import { afterEach, beforeEach, expect, it, setSystemTime } from "bun:test";
import { Effect } from "effect";
import { RedisError } from "effect/persistence/Redis";
import { eq } from "drizzle-orm";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import {
  timerHistoryEntryTable,
  timerTable,
} from "#src/database/drizzle/timer.schema";
import { eventHeroCheckOutboxTable } from "#src/database/drizzle/event-hero-check-outbox.schema";
import { buildTimerKey } from "./timer-key.js";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import { makeAutoTimer, type AutoTimerPorts } from "./timer-auto.data-layer.js";
import { makeDeleteTimer } from "./timer-delete.data-layer.js";
import { makeResetTimer } from "./timer-reset.data-layer.js";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { makeEventTimerStore } from "#src/events/respawn/event-timer.repository";
import { TimerHistoryAction } from "./timers.types.js";
import {
  singleFlightLocks,
  seedCatchingMember,
} from "./timer-auto.fixtures.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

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

const makeReporter = (
  database: Parameters<typeof makeAutoTimer>[0],
  set: AutoTimerPorts["set"] = () => Effect.void,
) => {
  const publications: string[] = [];
  const updates: unknown[] = [];

  const ports: AutoTimerPorts = {
    closeKilledNpcGatherings: () => Effect.void,
    get: () => Effect.succeed(null),
    set,
    locks: singleFlightLocks(),
    invalidateList: () => Effect.void,
    publishHeroRun: () => Effect.void,
    publishHeroSighting: () => Effect.void,
    signalEventHeroChecks: Effect.void,
    withLock: (_key, operation) => operation,
    publish: (routingKey, payload) =>
      Effect.sync(() => {
        publications.push(routingKey);

        if (routingKey === RabbitRoutingKey.GUILDS_TIMERS_UPDATE)
          updates.push(payload);
      }),
  };

  return {
    create: makeAutoTimer(database, ports),
    publications,
    updates,
    ports,
  };
};

it("writes a kill within the dedup window of an event respawn window that has no CREATE history", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const { database } = boundary;

    const { guild, member } = await boundary.run(seedCatchingMember(database));
    const now = new Date(fixedNow);
    await boundary.run(
      database.insert(timerTable).values({
        guildId: guild.id,
        world: "world",
        npcId: 300,
        timerKey: buildTimerKey(300, "Hero"),
        createdById: member.id,
        npc: { id: 300, name: "Hero", lvl: 100, type: "hero" },
        minSpawnTime: now,
        maxSpawnTime: new Date(now.getTime() + 60_000),
        windowOpenedAt: now,
        updatedAt: now,
      }),
    );

    const { create, publications } = makeReporter(database);
    await boundary.run(
      create(
        { discordId: member.userId, userId: "user" },
        {
          ...request,
          npc: {
            ...request.npc,
            icon: "https://micc.garmory-cdn.cloud/obrazki/npc/her/hero.png",
          },
        },
      ),
    );

    expect(
      await boundary.run(database.select().from(timerHistoryEntryTable)),
    ).toMatchObject([
      { action: TimerHistoryAction.CREATE, npc: { icon: "her/hero.png" } },
    ]);
    expect(
      (await boundary.run(database.select().from(timerTable))).map(
        ({ latestRespBaseSeconds, npc }) => ({ latestRespBaseSeconds, npc }),
      ),
    ).toMatchObject([
      { latestRespBaseSeconds: 60, npc: { icon: "her/hero.png" } },
    ]);
    expect(
      (
        await boundary.run(database.select().from(eventHeroCheckOutboxTable))
      ).map(({ payload }) => payload.npcIcon),
    ).toEqual(["her/hero.png"]);
    expect(publications).toEqual([
      RabbitRoutingKey.GUILDS_TIMERS_UPDATE,
      RabbitRoutingKey.NOTIFICATIONS_TIMER_UPDATED,
    ]);
  } finally {
    await boundary.dispose();
  }
});

it.each([false, true])(
  "republishes the original timer and author after a Redis failure, counting only the next kill after the dedup window (restored window: %s)",
  async (restoredWindow) => {
    const boundary = await createDatabaseBoundary();

    try {
      const { database } = boundary;

      const { guild, member } = await boundary.run(
        seedCatchingMember(database),
      );

      let failCacheWrite = true;

      const { create, publications, updates } = makeReporter(database, () =>
        failCacheWrite
          ? Effect.fail(new RedisError({ cause: "Redis unavailable" }))
          : Effect.void,
      );

      const identity = { discordId: member.userId, userId: "user" };

      const firstResult = await boundary.run(
        create(identity, {
          ...request,
          actorCharacter: {
            accountId: request.accountId,
            characterId: request.characterId,
            name: "Reporter",
            lvl: 120,
          },
        }).pipe(Effect.result),
      );

      expect(firstResult._tag).toBe("Failure");

      if (restoredWindow) {
        await boundary.run(
          database.update(timerTable).set({
            windowOpenedAt: new Date(fixedNow.getTime() - 60_000),
          }),
        );
      }

      const acceptedTimers = await boundary.run(
        database.select().from(timerTable),
      );

      expect(acceptedTimers).toHaveLength(1);

      failCacheWrite = false;
      expect(await boundary.run(create(identity, request))).toEqual({
        submittedGuilds: [{ guildId: guild.id, guildName: guild.name }],
        rejectedGuilds: [],
      });
      expect(await boundary.run(database.select().from(timerTable))).toEqual(
        acceptedTimers,
      );
      expect(
        await boundary.run(database.select().from(timerHistoryEntryTable)),
      ).toHaveLength(1);
      expect(
        await boundary.run(database.select().from(eventHeroCheckOutboxTable)),
      ).toHaveLength(1);
      expect(publications).toEqual([
        RabbitRoutingKey.GUILDS_TIMERS_UPDATE,
        RabbitRoutingKey.NOTIFICATIONS_TIMER_UPDATED,
        RabbitRoutingKey.GUILDS_TIMERS_UPDATE,
        RabbitRoutingKey.NOTIFICATIONS_TIMER_UPDATED,
      ]);
      expect(updates[1]).toMatchObject({
        member: { id: member.id },
        actorCharacter: { name: "Reporter", lvl: 120 },
      });
      publications.length = 0;

      const previousKill = new Date(fixedNow.getTime() - 31_000);
      await boundary.run(
        database
          .update(timerHistoryEntryTable)
          .set({ createdAt: previousKill })
          .where(eq(timerHistoryEntryTable.action, TimerHistoryAction.CREATE)),
      );
      await boundary.run(
        database.update(timerTable).set({
          windowOpenedAt: previousKill,
          wasReset: true,
          updatedAt: fixedNow,
        }),
      );
      await boundary.run(
        create(identity, { ...request, respBaseSeconds: 120 }),
      );
      expect(
        (await boundary.run(database.select().from(timerTable))).map(
          ({ latestRespBaseSeconds, wasReset }) => ({
            latestRespBaseSeconds,
            wasReset,
          }),
        ),
      ).toEqual([{ latestRespBaseSeconds: 120, wasReset: false }]);
      expect(
        await boundary.run(database.select().from(timerHistoryEntryTable)),
      ).toHaveLength(2);
      expect(publications).toEqual([
        RabbitRoutingKey.GUILDS_TIMERS_UPDATE,
        RabbitRoutingKey.NOTIFICATIONS_TIMER_UPDATED,
      ]);
    } finally {
      await boundary.dispose();
    }
  },
);

it.each(["deleted", "closed by an event", "reset"] as const)(
  "does not republish a timer or schedule notifications when the kill is reported again after the timer was %s",
  async (change) => {
    const boundary = await createDatabaseBoundary();

    try {
      const { database, run } = boundary;
      const { guild, member } = await run(seedCatchingMember(database));
      const { create, ports, publications } = makeReporter(database);
      const identity = { discordId: member.userId, userId: "user" };

      const access = {
        ...identity,
        guild,
        roles: [],
        accessPolicy: createAccessPolicy({ capabilities: [Capability.ADMIN] }),
      };

      await run(create(identity, request));
      const [timer] = await run(database.select().from(timerTable));

      if (!timer) throw new Error("Missing timer after kill");

      const { timerKey, world, updatedAt } = timer;

      if (change === "deleted") {
        await run(makeDeleteTimer(database, ports)(access, timerKey, world));
      } else if (change === "closed by an event") {
        await run(
          makeEventTimerStore(database).deleteTimer(
            guild.id,
            world,
            timerKey,
            updatedAt,
          ),
        );
      } else {
        await run(makeResetTimer(database, ports)(access, timerKey, { world }));
      }

      const before = await run(database.select().from(timerTable));
      publications.length = 0;
      await run(create(identity, request));
      expect(publications).toEqual([]);
      expect(await run(database.select().from(timerTable))).toEqual(before);
      expect(
        await run(database.select().from(eventHeroCheckOutboxTable)),
      ).toHaveLength(1);
    } finally {
      await boundary.dispose();
    }
  },
);
