import { makeNotificationDeliveryResult } from "#src/notifications/delivery/notification-delivery-result";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  setSystemTime,
} from "bun:test";
import { asc, eq } from "drizzle-orm";
import { Effect, Option } from "effect";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import {
  createNotificationJobFixture,
  createNotificationRuleFixture,
  createNotificationTargetFixture,
} from "../../../test/notification-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../../test/organization-fixtures.js";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import {
  notificationJobTable,
  notificationRuleTable,
  notificationRuleTargetTable,
  notificationTargetTable,
} from "#src/database/drizzle/notification.schema";
import {
  timerHistoryEntryTable,
  timerTable,
} from "#src/database/drizzle/timer.schema";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import { makeNotificationContent } from "#src/notifications/content/notification-content.service";
import type { LootDrawResolvedNotificationEvent } from "@lootlog/schema/notifications";
import { makeNotificationEventStore } from "#src/notifications/delivery/notification-event.repository";
import { makeNotificationsEvents } from "#src/notifications/delivery/notifications-events.handler";
import {
  makeNotificationJobRebuild,
  timerSourceEntityId,
} from "#src/notifications/jobs/notification-job-rebuild";
import { makeNotificationJobScheduler } from "#src/notifications/jobs/notification-job-scheduler";
import { makeNotificationJobStore } from "#src/notifications/jobs/notification-job.repository";
import { makeNotificationMatching } from "#src/notifications/rules/notification-matching.service";
import { makeNotificationRuleOperations } from "#src/notifications/rules/notification-rule-operations";
import { makeNotificationGuildTargets } from "#src/notifications/targets/notification-guild-targets";
import { makeAutoTimer } from "#src/timers/timer-auto.data-layer";
import type { CreateAutoTimerRequest } from "#src/contracts/timers/schemas";
import type { HeroSightingResponse } from "#src/contracts/hero-sightings/schemas";
import { decodeRabbitEventJson } from "@lootlog/protocol/rabbit/events";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const minute = 60_000;

const timerRule = (id: number, npcIds: readonly number[]) =>
  createNotificationRuleFixture({
    id,
    ownerType: "GUILD",
    ownerId: "guild-1",
    guildId: "guild-1",
    world: "fobos",
    triggerType: "TIMER_BEFORE_SPAWN",
    filters: { npcIds: [...npcIds] },
    scheduleStrategy: "SPAWN_WINDOW_RELATIVE",
    scheduleAnchor: "MIN_SPAWN",
    scheduleOffsetMinutes: 5,
    scheduledAt: null,
  });

const channel = (
  id: number,
  overrides: { active?: boolean; canSend?: boolean } = {},
) =>
  createNotificationTargetFixture({
    id,
    ownerType: "GUILD",
    ownerId: "guild-1",
    targetType: "CHANNEL",
    externalId: `channel-${id}`,
    ...overrides,
  });

const seedTimerNotifications = async (options: {
  readonly rules: ReturnType<typeof timerRule>[];
  readonly links: ReadonlyArray<{ ruleId: number; targetId: number }>;
  readonly now: number;
}) => {
  const boundary = await createDatabaseBoundary();
  const { database } = boundary;

  await boundary.run(database.insert(guildTable).values(createGuildFixture()));
  await boundary.run(
    database
      .insert(memberTable)
      .values(createMemberFixture({ globalUserId: "user-1" })),
  );
  await boundary.run(
    database
      .insert(notificationTargetTable)
      .values([channel(1), channel(2), channel(3, { active: false })]),
  );
  await boundary.run(
    database.insert(notificationRuleTable).values(options.rules),
  );
  await boundary.run(
    database.insert(notificationRuleTargetTable).values([...options.links]),
  );
  await boundary.run(
    database.insert(timerTable).values(
      [101, 102, 103].map((npcId, index) => ({
        guildId: "guild-1",
        createdById: 1,
        npcId,
        timerKey: `hero:${npcId}`,
        world: "fobos",
        npc: { name: `NPC ${npcId}` },
        minSpawnTime: new Date(options.now + (60 + index) * minute),
        maxSpawnTime: new Date(options.now + 120 * minute),
        updatedAt: new Date(options.now),
      })),
    ),
  );

  return makeJobFixture(boundary);
};

const makeJobFixture = (
  boundary: Awaited<ReturnType<typeof createDatabaseBoundary>>,
) => {
  const { database } = boundary;
  const enqueued: string[] = [];

  const scheduler = makeNotificationJobScheduler(database, {
    add: (jobId) => Effect.sync(() => void enqueued.push(jobId)),
    remove: () => Effect.void,
  });

  const store = makeNotificationJobStore(database);
  const matching = makeNotificationMatching(database);
  const content = makeNotificationContent();

  const makeRebuild = (permitted: boolean) =>
    makeNotificationJobRebuild(
      {
        findRule: store.findRule,
        findRules: store.findRules,
        timers: store.findTimers,
      },
      (filters, timer) => matching.matchesTimerRule(filters, timer),
      () => Effect.succeed(permitted),
      {
        timer: (timerOptions) =>
          content.buildTimerNotificationPayload(timerOptions),
        scheduledMessage: (scheduledOptions) =>
          content.buildScheduledMessagePayload(scheduledOptions),
      },
      scheduler,
    );

  const jobs = () =>
    boundary.run(
      database
        .select({
          id: notificationJobTable.id,
          ruleId: notificationJobTable.ruleId,
          targetId: notificationJobTable.targetId,
          status: notificationJobTable.status,
          sourceEntityId: notificationJobTable.sourceEntityId,
          scheduledFor: notificationJobTable.scheduledFor,
        })
        .from(notificationJobTable)
        .orderBy(
          asc(notificationJobTable.ruleId),
          asc(notificationJobTable.sourceEntityId),
          asc(notificationJobTable.targetId),
          asc(notificationJobTable.status),
        ),
    );

  return {
    boundary,
    database,
    scheduler,
    store,
    matching,
    makeRebuild,
    enqueued,
    jobs,
  };
};

const staleTimerJob = (
  id: string,
  ruleId: number,
  npcId: number,
  scheduledFor: Date,
) =>
  createNotificationJobFixture({
    id,
    idempotencyKey: id,
    ruleId,
    targetId: 1,
    ownerType: "GUILD",
    ownerId: "guild-1",
    jobKind: "SCHEDULED",
    status: "PENDING",
    scheduledFor,
    sourceEntityType: "timer",
    sourceEntityId: timerSourceEntityId({
      guildId: "guild-1",
      world: "fobos",
      timerKey: `hero:${npcId}`,
    }),
  });

const instantEvents = (
  fixture: Awaited<ReturnType<typeof seedTimerNotifications>>,
  overrides?: Partial<
    Pick<
      Parameters<typeof makeNotificationsEvents>[0],
      "isGatheringActive" | "editDiscordMessage" | "rebuild"
    >
  >,
) =>
  makeNotificationsEvents({
    store: makeNotificationEventStore(fixture.database),
    scheduler: fixture.scheduler,
    matching: fixture.matching,
    guildTargets: makeNotificationGuildTargets(
      fixture.database,
      { selectable: () => Effect.die("channels must not be listed") },
      fixture.scheduler,
    ),
    findGuilds: () => Effect.succeed([]),
    delivery: makeNotificationDeliveryResult(
      { find: fixture.store.findJob, record: fixture.store.recordDelivery },
      fixture.scheduler,
      () => Effect.void,
      () => Effect.void,
    ),
    rebuild: fixture.makeRebuild(false),
    content: makeNotificationContent(),
    ...overrides,
  });

describe("notification job rebuild", () => {
  it("queues personal messages on creation and re-enabling, canceling pending deliveries when disabled or switched to another trigger", async () => {
    const boundary = await createDatabaseBoundary();

    try {
      const { database, scheduler, makeRebuild, enqueued, jobs } =
        makeJobFixture(boundary);

      const target = createNotificationTargetFixture();
      await boundary.run(
        database.insert(notificationTargetTable).values(target),
      );

      const rules = makeNotificationRuleOperations(database, {
        ensureGuildPermissions: () =>
          Effect.die("Unexpected guild permission check"),
        rebuildJobs: makeRebuild(false).rebuildRule,
        cancelJobs: scheduler.cancel,
        buildTestPayload: () => Effect.die("Unexpected test payload"),
        createTestJob: scheduler.create,
        enqueueJob: scheduler.enqueue,
      });

      const scheduledAt = "2026-12-01T14:00:00.000Z";

      const rule = await boundary.run(
        rules.createUser(target.ownerId, "account", {
          triggerType: "SCHEDULED_MESSAGE",
          targetIds: [target.id],
          scheduledAt,
          contentTemplate: "Reminder",
        }),
      );

      const initial = await jobs();
      expect(initial).toMatchObject([
        {
          ruleId: rule.id,
          targetId: target.id,
          status: "PENDING",
          scheduledFor: new Date(scheduledAt),
        },
      ]);
      expect(enqueued).toEqual(initial.map((job) => job.id));

      const pending = async () =>
        (await jobs()).filter((job) => job.status === "PENDING");

      await boundary.run(
        rules.updateUser(target.ownerId, rule.id, { name: "Edited reminder" }),
      );
      expect(await pending()).toMatchObject([
        { scheduledFor: new Date(scheduledAt) },
      ]);
      await boundary.run(
        rules.updateUser(target.ownerId, rule.id, { enabled: false }),
      );
      expect(await pending()).toEqual([]);
      await boundary.run(
        rules.updateUser(target.ownerId, rule.id, { enabled: true }),
      );
      expect(await pending()).toMatchObject([
        { id: enqueued.at(-1), scheduledFor: new Date(scheduledAt) },
      ]);
      await boundary.run(
        rules.updateUser(target.ownerId, rule.id, {
          triggerType: "NPC_SPAWNED",
          world: "fobos",
        }),
      );
      expect((await jobs()).map((job) => job.status)).toEqual(
        enqueued.map(() => "CANCELED"),
      );
    } finally {
      await boundary.dispose();
    }
  });

  it("schedules matching organization loot alerts with no personal watches", async () => {
    const fixture = await seedTimerNotifications({
      rules: ["LEGENDARY", "COMMON"].map((rarity, index) => ({
        ...timerRule(index + 1, []),
        triggerType: "GUILD_LOOT_DROPPED",
        filters: { rarities: [rarity] },
      })),
      links: [
        { ruleId: 1, targetId: 1 },
        { ruleId: 2, targetId: 2 },
      ],
      now: fixedNow.getTime(),
    });

    try {
      await fixture.boundary.run(
        instantEvents(fixture).handleLootCreated({
          version: 2,
          lootId: 11,
          guildIds: ["guild-1"],
          world: "fobos",
          itemIds: [17],
          itemNames: ["Miecz"],
          itemRarities: ["LEGENDARY"],
          npcs: [],
        }),
      );

      expect((await fixture.jobs()).map((job) => job.targetId)).toEqual([1]);
    } finally {
      await fixture.boundary.dispose();
    }
  });

  it("closes only the late Discord message when a gathering ends between deliveries", async () => {
    const fixture = await seedTimerNotifications({
      rules: [
        {
          ...timerRule(7, []),
          triggerType: "PARTY_GATHERING_CREATED",
          filters: {},
        },
      ],
      links: [
        { ruleId: 7, targetId: 1 },
        { ruleId: 7, targetId: 2 },
      ],
      now: fixedNow.getTime(),
    });

    try {
      let active = true;
      const edits: string[] = [];

      const events = instantEvents(fixture, {
        isGatheringActive: () => Effect.succeed(active),
        editDiscordMessage: ({ editMessageId }) =>
          Effect.sync(() => {
            edits.push(editMessageId);
          }),
      });

      const gathering = {
        guildId: "guild-1",
        notificationId: "room-1",
        world: "fobos",
        description: "Heros",
        organizerName: "Tropiciel",
      };

      await fixture.boundary.run(events.handlePartyGatheringCreated(gathering));
      const jobs = await fixture.jobs();

      for (const row of jobs) {
        await fixture.boundary.run(fixture.store.claimJob(row.id, false, 0));
        await fixture.boundary.run(
          fixture.store.claimDiscordDelivery(row.id, 1),
        );
      }

      const deliver = (index: number) =>
        fixture.boundary.run(
          events.handleDeliveryResult({
            notificationJobId: jobs[index]?.id ?? "",
            attempt: 1,
            success: true,
            retryable: false,
            deliveredAt: fixedNow.toISOString(),
            providerMessageId: "message-" + index,
          }),
        );

      await deliver(0);
      expect(edits).toEqual([]);
      active = false;
      await fixture.boundary.run(events.handlePartyGatheringClosed(gathering));
      expect(edits).toEqual(["message-0"]);
      await deliver(1);
      expect(edits).toEqual(["message-0", "message-1"]);
    } finally {
      await fixture.boundary.dispose();
    }
  });

  it("preserves the deployed timer source entity identifier", () => {
    expect(
      timerSourceEntityId({
        guildId: "guild-1",
        world: "fobos",
        timerKey: "hero:17",
      }),
    ).toBe("guild-1:fobos:hero:17");
  });

  it("does no scheduler work for a missing rule", async () => {
    const rebuild = makeNotificationJobRebuild(
      {
        findRule: () => Effect.succeed(null),
        findRules: () => Effect.die("rule lookup must not run"),
        timers: () => Effect.die("timer lookup must not run"),
      },
      () => true,
      () => Effect.succeed(true),
      { timer: () => ({}), scheduledMessage: () => ({}) },
      {
        cancel: () => Effect.die("cancel must not run"),
        create: () => Effect.die("create must not run"),
        enqueue: () => Effect.die("enqueue must not run"),
      },
    );

    await Effect.runPromise(rebuild.rebuildRule(404));
  });

  it("rebuilds a rule into one job per eligible target for every matching timer and cancels stale jobs", async () => {
    const now = fixedNow.getTime();

    const fixture = await seedTimerNotifications({
      rules: [timerRule(7, [101, 102])],
      links: [1, 2, 3].map((targetId) => ({ ruleId: 7, targetId })),
      now,
    });

    try {
      await fixture.boundary.run(
        fixture.database
          .insert(notificationJobTable)
          .values(staleTimerJob("stale", 7, 101, new Date(now + minute))),
      );

      await fixture.boundary.run(fixture.makeRebuild(true).rebuildRule(7));

      const jobs = await fixture.jobs();

      expect(jobs.map(({ id, status }) => ({ id, status }))).toContainEqual({
        id: "stale",
        status: "CANCELED",
      });

      const created = jobs.filter(({ id }) => id !== "stale");

      expect(
        created.map(({ targetId, status, sourceEntityId, scheduledFor }) => ({
          targetId,
          status,
          sourceEntityId,
          scheduledFor: scheduledFor.getTime(),
        })),
      ).toEqual(
        [101, 102].flatMap((npcId, index) =>
          [1, 2].map((targetId) => ({
            targetId,
            status: "PENDING",
            sourceEntityId: `guild-1:fobos:hero:${npcId}`,
            scheduledFor: now + (55 + index) * minute,
          })),
        ),
      );
      expect(fixture.enqueued.toSorted()).toEqual(
        created.map(({ id }) => id).toSorted(),
      );
    } finally {
      await fixture.boundary.dispose();
    }
  });

  it("never announces a closed spawn window and does not resend a past-due occurrence on the next rebuild", async () => {
    const now = fixedNow.getTime();

    const fixture = await seedTimerNotifications({
      rules: [timerRule(7, [104, 105])],
      links: [{ ruleId: 7, targetId: 1 }],
      now,
    });

    try {
      await fixture.boundary.run(
        fixture.database.insert(timerTable).values([
          {
            guildId: "guild-1",
            createdById: 1,
            npcId: 104,
            timerKey: "hero:104",
            world: "fobos",
            npc: { name: "NPC 104" },
            minSpawnTime: new Date(now - 120 * minute),
            maxSpawnTime: new Date(now - 60 * minute),
            updatedAt: new Date(now - 180 * minute),
          },
          {
            guildId: "guild-1",
            createdById: 1,
            npcId: 105,
            timerKey: "hero:105",
            world: "fobos",
            npc: { name: "NPC 105" },
            minSpawnTime: new Date(now - 10 * minute),
            maxSpawnTime: new Date(now + 30 * minute),
            updatedAt: new Date(now - 60 * minute),
          },
        ]),
      );

      const rebuild = fixture.makeRebuild(true);

      await fixture.boundary.run(rebuild.rebuildRule(7));

      const first = await fixture.jobs();

      expect(first.map(({ sourceEntityId }) => sourceEntityId)).toEqual([
        "guild-1:fobos:hero:105",
      ]);

      await fixture.boundary.run(
        fixture.database
          .update(notificationJobTable)
          .set({ status: "SENT" })
          .where(eq(notificationJobTable.id, first[0]!.id)),
      );
      await fixture.boundary.run(rebuild.rebuildRule(7));

      expect(
        (await fixture.jobs()).map(({ id, status }) => ({ id, status })),
      ).toEqual([{ id: first[0]!.id, status: "SENT" }]);
    } finally {
      await fixture.boundary.dispose();
    }
  });

  it("keeps a past-due reminder sent under a pre-occurrence key but still announces a new spawn window", async () => {
    const now = fixedNow.getTime();

    const fixture = await seedTimerNotifications({
      rules: [timerRule(7, [105, 106])],
      links: [{ ruleId: 7, targetId: 1 }],
      now,
    });

    const window = (minutes: readonly [number, number]) => ({
      minSpawnTime: new Date(now + minutes[0] * minute),
      maxSpawnTime: new Date(now + minutes[1] * minute),
    });

    const open = window([-10, 30]);

    try {
      await fixture.boundary.run(
        fixture.database.insert(timerTable).values(
          [105, 106].map((npcId) => ({
            guildId: "guild-1",
            createdById: 1,
            npcId,
            timerKey: `hero:${npcId}`,
            world: "fobos",
            npc: { name: `NPC ${npcId}` },
            ...open,
            updatedAt: new Date(now - 60 * minute),
          })),
        ),
      );

      await fixture.boundary.run(
        fixture.database.insert(notificationJobTable).values(
          (
            [
              [105, open],
              [106, window([-300, -260])],
            ] as const
          ).map(([npcId, sent]) =>
            createNotificationJobFixture({
              ...staleTimerJob(
                `legacy-${npcId}`,
                7,
                npcId,
                new Date(now - 5 * minute),
              ),
              targetId: 1,
              status: "SENT",
              payloadSnapshot: {
                minSpawnTime: sent.minSpawnTime.toISOString(),
                maxSpawnTime: sent.maxSpawnTime.toISOString(),
              },
            }),
          ),
        ),
      );

      await fixture.boundary.run(fixture.makeRebuild(true).rebuildRule(7));

      const created = (await fixture.jobs()).filter(
        ({ id }) => !id.startsWith("legacy-"),
      );

      expect(created.map(({ sourceEntityId }) => sourceEntityId)).toEqual([
        "guild-1:fobos:hero:106",
      ]);
    } finally {
      await fixture.boundary.dispose();
    }
  });

  it("rebuilds an updated timer for every matching rule without touching other timers", async () => {
    const now = fixedNow.getTime();

    const fixture = await seedTimerNotifications({
      rules: [timerRule(7, [101]), timerRule(8, []), timerRule(9, [102])],
      links: [
        { ruleId: 7, targetId: 1 },
        { ruleId: 7, targetId: 2 },
        { ruleId: 8, targetId: 2 },
        { ruleId: 8, targetId: 3 },
        { ruleId: 9, targetId: 1 },
      ],
      now,
    });

    try {
      await fixture.boundary.run(
        fixture.database
          .insert(notificationJobTable)
          .values([
            staleTimerJob("stale", 7, 101, new Date(now + minute)),
            staleTimerJob("other-timer", 8, 102, new Date(now + minute)),
          ]),
      );

      const events = instantEvents(fixture);

      await fixture.boundary.run(
        events.handleTimerUpdated({
          guildId: "guild-1",
          world: "fobos",
          npcId: 101,
          timerKey: "hero:101",
          minSpawnTime: new Date(now + 90 * minute),
          maxSpawnTime: new Date(now + 120 * minute),
          npc: { name: "NPC 101" },
        }),
      );

      const jobs = await fixture.jobs();

      expect(
        jobs.map(({ ruleId, targetId, status, sourceEntityId }) => ({
          ruleId,
          targetId,
          status,
          sourceEntityId,
        })),
      ).toEqual([
        {
          ruleId: 7,
          targetId: 1,
          status: "BLOCKED",
          sourceEntityId: "guild-1:fobos:hero:101",
        },
        {
          ruleId: 7,
          targetId: 1,
          status: "CANCELED",
          sourceEntityId: "guild-1:fobos:hero:101",
        },
        {
          ruleId: 7,
          targetId: 2,
          status: "BLOCKED",
          sourceEntityId: "guild-1:fobos:hero:101",
        },
        {
          ruleId: 8,
          targetId: 2,
          status: "BLOCKED",
          sourceEntityId: "guild-1:fobos:hero:101",
        },
        {
          ruleId: 8,
          targetId: 1,
          status: "PENDING",
          sourceEntityId: "guild-1:fobos:hero:102",
        },
      ]);
      expect(fixture.enqueued).toEqual([]);
    } finally {
      await fixture.boundary.dispose();
    }
  });

  it("schedules a template rule for every spawn of that template from game client submissions", async () => {
    const now = fixedNow.getTime();

    const templateRule = (
      id: number,
      overrides: Partial<ReturnType<typeof timerRule>>,
    ) => ({
      ...timerRule(id, []),
      filters: { npcTemplateIds: [257_636] },
      ...overrides,
    });

    const fixture = await seedTimerNotifications({
      rules: [
        templateRule(7, {}),
        templateRule(8, { world: "tempest" }),
        timerRule(10, [313_103]),
      ],
      links: [7, 8, 10].map((ruleId) => ({ ruleId, targetId: 1 })),
      now,
    });

    try {
      const { boundary, database } = fixture;

      await boundary.run(
        database
          .insert(guildTable)
          .values(createGuildFixture({ id: "guild-2", ownerId: "owner-2" })),
      );
      await boundary.run(
        database
          .insert(notificationRuleTable)
          .values(templateRule(9, { ownerId: "guild-2", guildId: "guild-2" })),
      );
      await boundary.run(
        database
          .insert(notificationRuleTargetTable)
          .values({ ruleId: 9, targetId: 1 }),
      );
      await boundary.run(
        database.update(guildTable).set({ ownerId: "user-1" }),
      );
      await boundary.run(
        database.insert(userCharactersLootlogSettingsTable).values({
          userId: "user-1",
          accountId: "1",
          characterId: "2",
          catchingGuildIds: ["guild-1"],
          updatedAt: new Date(now),
        }),
      );

      const events = instantEvents(fixture, {
        rebuild: fixture.makeRebuild(true),
      });

      const published: string[] = [];

      const submit = makeAutoTimer(database, {
        closeKilledNpcGatherings: () => Effect.void,
        get: () => Effect.succeed(null),
        set: () => Effect.void,
        locks: {
          singleFlight: (_options, read, fill) =>
            Effect.flatMap(
              read,
              Option.match({ onSome: Effect.succeed, onNone: () => fill }),
            ),
        },
        invalidateList: () => Effect.void,
        publishHeroRun: () => Effect.void,
        publishHeroSighting: () => Effect.void,
        signalEventHeroChecks: Effect.void,
        withLock: (_key, operation) => operation,
        publish: (routingKey, payload) =>
          Effect.sync(() => {
            if (routingKey === RabbitRoutingKey.NOTIFICATIONS_TIMER_UPDATED)
              published.push(JSON.stringify(payload));
          }),
      });

      const kill = (
        npc: Pick<CreateAutoTimerRequest["npc"], "id" | "templateId">,
      ) =>
        boundary.run(
          submit(
            { discordId: "user-1", userId: "user" },
            {
              respBaseSeconds: 3_600,
              world: "fobos",
              npc: {
                ...npc,
                name: "Vonaros",
                location: "Map",
                lvl: 64,
                wt: 31,
                icon: "vonaros.gif",
                type: 2,
              },
              accountId: "1",
              characterId: "2",
            },
          ),
        );

      await kill({ id: 313_103, templateId: 257_636 });
      await kill({ id: 313_104, templateId: 257_636 });
      await kill({ id: 313_105, templateId: 300_351 });
      await kill({ id: 313_103, templateId: 257_636 });

      for (const payload of published.splice(0)) {
        await boundary.run(
          events.handleTimerUpdated(
            decodeRabbitEventJson(
              RabbitRoutingKey.NOTIFICATIONS_TIMER_UPDATED,
              payload,
            ),
          ),
        );
      }

      const scheduled = async () =>
        (await fixture.jobs())
          .filter(({ status }) => status === "PENDING")
          .map(({ ruleId, sourceEntityId }) => [ruleId, sourceEntityId]);

      const vonaros = (runtimeId: number) =>
        `guild-1:fobos:${runtimeId}:vonaros`;

      expect(await scheduled()).toEqual([
        [7, vonaros(313_103)],
        [7, vonaros(313_104)],
        [10, vonaros(313_103)],
      ]);

      await boundary.run(
        database
          .update(timerHistoryEntryTable)
          .set({ createdAt: new Date(now - 60_000) }),
      );
      await kill({ id: 313_104 });

      const timers = await boundary.run(
        database
          .select({ npcId: timerTable.npcId, npc: timerTable.npc })
          .from(timerTable)
          .where(eq(timerTable.npcId, 313_104)),
      );

      expect(timers).toMatchObject([{ npc: { templateId: 257_636 } }]);

      for (const payload of published.splice(0)) {
        await boundary.run(
          events.handleTimerUpdated(
            decodeRabbitEventJson(
              RabbitRoutingKey.NOTIFICATIONS_TIMER_UPDATED,
              payload,
            ),
          ),
        );
      }

      expect(await scheduled()).toEqual([
        [7, vonaros(313_103)],
        [7, vonaros(313_104)],
        [10, vonaros(313_103)],
      ]);
    } finally {
      await fixture.boundary.dispose();
    }
  });

  it("fails a timer fact whose rule could not be rebuilt so the consumer retries it", async () => {
    const now = fixedNow.getTime();

    const fixture = await seedTimerNotifications({
      rules: [timerRule(7, [101])],
      links: [{ ruleId: 7, targetId: 1 }],
      now,
    });

    try {
      const rebuild = fixture.makeRebuild(false);
      let failRebuild = true;

      const events = instantEvents(fixture, {
        rebuild: {
          ...rebuild,
          rebuildTimer: (ruleIds, event) =>
            failRebuild
              ? Effect.fail(new Error("database unavailable"))
              : rebuild.rebuildTimer(ruleIds, event),
        },
      });

      const event = {
        guildId: "guild-1",
        world: "fobos",
        npcId: 101,
        timerKey: "hero:101",
        minSpawnTime: new Date(now + 90 * minute),
        maxSpawnTime: new Date(now + 120 * minute),
        npc: { name: "NPC 101" },
      };

      const failed = await fixture.boundary.run(
        events.handleTimerUpdated(event).pipe(Effect.result),
      );

      expect(failed._tag).toBe("Failure");
      expect(await fixture.jobs()).toEqual([]);

      failRebuild = false;
      await fixture.boundary.run(events.handleTimerUpdated(event));

      expect((await fixture.jobs()).map(({ ruleId }) => ruleId)).toEqual([7]);
    } finally {
      await fixture.boundary.dispose();
    }
  });

  it("does not rebuild a timer for a rule disabled after it was listed", async () => {
    const now = fixedNow.getTime();

    const fixture = await seedTimerNotifications({
      rules: [timerRule(7, [101])],
      links: [{ ruleId: 7, targetId: 1 }],
      now,
    });

    try {
      await fixture.boundary.run(
        fixture.database
          .update(notificationRuleTable)
          .set({ enabled: false })
          .where(eq(notificationRuleTable.id, 7)),
      );

      const failures = await fixture.boundary.run(
        fixture.makeRebuild(true).rebuildTimer([7], {
          guildId: "guild-1",
          world: "fobos",
          npcId: 101,
          timerKey: "hero:101",
          minSpawnTime: new Date(now + 90 * minute),
          maxSpawnTime: new Date(now + 120 * minute),
          npc: { name: "NPC 101" },
        }),
      );

      expect(failures).toEqual([]);
      expect(await fixture.jobs()).toEqual([]);
      expect(fixture.enqueued).toEqual([]);
    } finally {
      await fixture.boundary.dispose();
    }
  });

  it("announces where a hero will spawn once, and never a roaming hero, not even when the detected spawn appears", async () => {
    const now = fixedNow.getTime();

    const fixture = await seedTimerNotifications({
      rules: [
        createNotificationRuleFixture({
          id: 7,
          ownerType: "GUILD",
          ownerId: "guild-1",
          guildId: "guild-1",
          world: "fobos",
          triggerType: "HERO_SIGHTED",
          filters: {},
        }),
        createNotificationRuleFixture({
          id: 8,
          ownerType: "GUILD",
          ownerId: "guild-1",
          guildId: "guild-1",
          world: "fobos",
          triggerType: "HERO_SIGHTED",
          filters: { npcLevelMin: 300 },
        }),
      ],
      links: [
        { ruleId: 7, targetId: 1 },
        { ruleId: 7, targetId: 3 },
        { ruleId: 8, targetId: 2 },
      ],
      now,
    });

    try {
      const events = instantEvents(fixture);

      const member = {
        memberId: 1,
        userId: "user-1",
        displayName: "Detector",
        avatarUrl: null,
      };

      const sighting: HeroSightingResponse = {
        manual: false,
        id: 41,
        guildId: "guild-1",
        world: "fobos",
        hero: { key: "tepeyollotl", name: "Tepeyollotl", lvl: 258, prof: null },
        state: "SPAWNING",
        mapName: "Skały Umarłych",
        firstSeenAt: new Date(now).toISOString(),
        lastSeenAt: new Date(now).toISOString(),
        spawnedAt: null,
        closedAt: null,
        closeReason: null,
        detectedBy: member,
        detectorCharacter: null,
        lastSeenBy: member,
        claims: [],
      };

      await fixture.boundary.run(events.handleHeroSightingUpdated(sighting));
      await fixture.boundary.run(events.handleHeroSightingUpdated(sighting));
      await fixture.boundary.run(
        events.handleHeroSightingUpdated({
          ...sighting,
          state: "ROAMING",
          spawnedAt: new Date(now).toISOString(),
        }),
      );
      await fixture.boundary.run(
        events.handleHeroSightingUpdated({
          ...sighting,
          closedAt: new Date(now).toISOString(),
          closeReason: "PROBABLY_KILLED",
        }),
      );

      const jobs = await fixture.boundary.run(
        fixture.database
          .select({
            targetId: notificationJobTable.targetId,
            sourceEventId: notificationJobTable.sourceEventId,
          })
          .from(notificationJobTable)
          .orderBy(asc(notificationJobTable.sourceEventId)),
      );

      expect(jobs).toEqual([
        { targetId: 1, sourceEventId: "hero-sighting:41:SPAWNING" },
      ]);
    } finally {
      await fixture.boundary.dispose();
    }
  });
  it("announces a loot draw once for each outcome, only on its world", async () => {
    const fixture = await seedTimerNotifications({
      rules: [
        createNotificationRuleFixture({
          id: 7,
          ownerType: "GUILD",
          ownerId: "guild-1",
          guildId: "guild-1",
          world: "fobos",
          triggerType: "LOOT_DRAW_RESOLVED",
          filters: {},
          contentTemplate: "{{itemName}}: {{outcome}}",
        }),
        createNotificationRuleFixture({
          id: 8,
          ownerType: "GUILD",
          ownerId: "guild-1",
          guildId: "guild-1",
          world: "nomada",
          triggerType: "LOOT_DRAW_RESOLVED",
          filters: {},
        }),
      ],
      links: [
        { ruleId: 7, targetId: 1 },
        { ruleId: 7, targetId: 3 },
        { ruleId: 8, targetId: 2 },
      ],
      now: fixedNow.getTime(),
    });

    try {
      const events = instantEvents(fixture);

      const drawn: LootDrawResolvedNotificationEvent = {
        guildId: "guild-1",
        world: "fobos",
        lootId: 77,
        outcome: "DRAWN",
        item: {
          hid: "hid",
          name: "Ślepie demona",
          icon: "nas/1.gif",
          lvl: 200,
        },
        npcName: "Tytan Ognia",
        draw: {
          id: 5,
          entrants: [
            { name: "Kaliandra", prof: "MAGE", lvl: 251, tickets: 3 },
            { name: "Grimm", prof: "WARRIOR", lvl: 248, tickets: 1 },
          ],
          winnerIndex: 1,
          drawnBy: "Wrona",
          voided: null,
        },
      };

      await fixture.boundary.run(events.handleLootDrawResolved(drawn));
      await fixture.boundary.run(events.handleLootDrawResolved(drawn));
      await fixture.boundary.run(
        events.handleLootDrawResolved({
          ...drawn,
          outcome: "VOIDED",
          draw: { ...drawn.draw, voided: { by: "Wrona", reason: "Wróg" } },
        }),
      );

      const jobs = await fixture.boundary.run(
        fixture.database
          .select({
            targetId: notificationJobTable.targetId,
            sourceEntityType: notificationJobTable.sourceEntityType,
            sourceEventId: notificationJobTable.sourceEventId,
            payloadSnapshot: notificationJobTable.payloadSnapshot,
          })
          .from(notificationJobTable)
          .orderBy(asc(notificationJobTable.sourceEventId)),
      );

      expect(
        jobs.map(({ targetId, sourceEntityType, sourceEventId }) => ({
          targetId,
          sourceEntityType,
          sourceEventId,
        })),
      ).toEqual([
        {
          targetId: 1,
          sourceEntityType: "loot-draw",
          sourceEventId: "loot-draw:5:DRAWN",
        },
        {
          targetId: 1,
          sourceEntityType: "loot-draw",
          sourceEventId: "loot-draw:5:VOIDED",
        },
      ]);
      expect(jobs.map(({ payloadSnapshot }) => payloadSnapshot)).toEqual([
        expect.objectContaining({
          content: "Ślepie demona: Wygrywa **Grimm** (1 los).",
          lootDraw: expect.objectContaining({ outcome: "DRAWN" }),
        }),
        expect.objectContaining({
          content:
            "Ślepie demona: Wynik unieważniony przez **Wrona** (wygrał Grimm). Powód: Wróg",
          lootDraw: expect.objectContaining({ outcome: "VOIDED" }),
        }),
      ]);
    } finally {
      await fixture.boundary.dispose();
    }
  });
});
