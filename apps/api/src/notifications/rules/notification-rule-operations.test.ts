import { afterEach, beforeEach, expect, setSystemTime, test } from "bun:test";
import { Effect, Schema } from "effect";
import { eq } from "drizzle-orm";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import { createGuildFixture } from "../../../test/organization-fixtures.js";
import {
  createNotificationJobFixture,
  createNotificationRuleFixture,
  createNotificationTargetFixture,
} from "../../../test/notification-fixtures.js";
import { UpdateNotificationRuleRequest } from "#src/contracts/notifications/schemas";
import { guildTable } from "#src/database/drizzle/organization.schema";
import {
  notificationJobTable,
  notificationRuleTable,
  notificationRuleTargetTable,
  notificationTargetTable,
  watchedItemTable,
} from "#src/database/drizzle/notification.schema";
import { NotificationTriggerType } from "@lootlog/schema/notifications";
import { ResourceConflictError } from "@lootlog/protocol/http/errors";
import { USER_PLANS } from "#src/plans/plan-catalog";
import { RESERVATION_REMINDER_RULE_NAME } from "./reservation-reminder.js";
import { makeNotificationUserTargets } from "../targets/notification-user-targets.js";
import { makeNotificationRuleOperations } from "./notification-rule-operations.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

test("five recent test deliveries exhaust the target quota but leave rule quota available", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const database = boundary.database;
    const oldest = new Date(fixedNow.getTime() - 60_000);
    const userRule = createNotificationRuleFixture();

    const guildRule = createNotificationRuleFixture({
      id: 8,
      ownerType: "GUILD",
      ownerId: "guild-1",
      guildId: "guild-1",
    });

    const userTarget = createNotificationTargetFixture();

    const guildTarget = createNotificationTargetFixture({
      id: 10,
      ownerType: "GUILD",
      ownerId: "guild-1",
      targetType: "CHANNEL",
      externalId: "channel-1",
    });

    await boundary.run(
      database.insert(guildTable).values(createGuildFixture()),
    );
    await boundary.run(
      database.insert(notificationRuleTable).values([userRule, guildRule]),
    );
    await boundary.run(
      database
        .insert(notificationTargetTable)
        .values([userTarget, guildTarget]),
    );
    await boundary.run(
      database.insert(notificationRuleTargetTable).values([
        { ruleId: userRule.id, targetId: userTarget.id },
        { ruleId: guildRule.id, targetId: guildTarget.id },
      ]),
    );
    await boundary.run(
      database.insert(notificationJobTable).values(
        [
          { rule: userRule, target: userTarget },
          { rule: guildRule, target: guildTarget },
        ].flatMap(({ rule, target }) =>
          Array.from({ length: 5 }, (_, index) =>
            createNotificationJobFixture({
              id: `test-${target.id}-${index}`,
              idempotencyKey: `test-${target.id}-${index}`,
              ruleId: rule.id,
              targetId: target.id,
              ownerType: rule.ownerType,
              ownerId: rule.ownerId,
              jobKind: "TEST",
              status: "SENT",
              createdAt: new Date(oldest.getTime() + index * 1000),
            }),
          ),
        ),
      ),
    );

    const rules = makeNotificationRuleOperations(database, {
      ensureGuildPermissions: () => Effect.void,
      rebuildJobs: () => Effect.void,
      cancelJobs: () => Effect.void,
      buildTestPayload: () => Effect.succeed({}),
      createTestJob: () => Effect.succeed(null),
      enqueueJob: () => Effect.void,
    });

    const targets = makeNotificationUserTargets(database, {
      cancel: () => Effect.die("unexpected cancellation"),
      create: () => Effect.die("unexpected job creation"),
      enqueue: () => Effect.die("unexpected job enqueue"),
    });

    const [target] = await boundary.run(targets.list("user-1"));

    const {
      items: [rule],
    } = await boundary.run(rules.listGuild("guild-1"));

    expect(target?.testTrigger).toEqual({
      limit: 5,
      used: 5,
      remaining: 0,
      windowSeconds: 900,
      nextAvailableAt: new Date(oldest.getTime() + 15 * 60_000).toISOString(),
    });
    expect(rule?.testTrigger).toEqual({
      limit: 10,
      used: 5,
      remaining: 5,
      windowSeconds: 900,
      nextAvailableAt: null,
    });
  } finally {
    await boundary.dispose();
  }
});

test("preserves an omitted end date and persists an explicitly cleared end date", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const database = boundary.database;
    const endDate = new Date("2099-09-03T10:00:00.000Z");
    await boundary.run(
      database.insert(notificationRuleTable).values(
        createNotificationRuleFixture({
          scheduledUntil: endDate,
          scheduledAt: new Date(0),
        }),
      ),
    );

    const rules = makeNotificationRuleOperations(database, {
      ensureGuildPermissions: () => Effect.void,
      rebuildJobs: () => Effect.void,
      cancelJobs: () => Effect.void,
      buildTestPayload: () => Effect.succeed({}),
      createTestJob: () => Effect.succeed(null),
      enqueueJob: () => Effect.void,
    });

    const decode = Schema.decodeUnknownSync(UpdateNotificationRuleRequest);

    const beforeUpdate = fixedNow.getTime();
    await boundary.run(
      rules.updateUser("user-1", 7, decode({ name: "Edited message" })),
    );
    const [edited] = await boundary.run(rules.listUser("user-1"));

    expect(edited?.scheduledUntil).toEqual(endDate);
    expect(edited?.scheduledAt?.getTime()).toBeGreaterThan(beforeUpdate);

    await boundary.run(
      rules.updateUser("user-1", 7, decode({ scheduledUntil: null })),
    );

    const [stored] = await boundary.run(
      database
        .select()
        .from(notificationRuleTable)
        .where(eq(notificationRuleTable.id, 7)),
    );

    expect(stored?.scheduledUntil).toBeNull();
    expect(stored?.scheduledAt).toEqual(edited?.scheduledAt);
    expect(
      (await boundary.run(rules.listUser("user-1")))[0]?.scheduledUntil,
    ).toBeNull();
  } finally {
    await boundary.dispose();
  }
});

test("counts only hand-made personal rules against the plan, not watched items or reservation reminders", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const database = boundary.database;
    const limit = USER_PLANS.free.notificationRules;

    const personal = Array.from({ length: limit - 1 }, (_, index) =>
      createNotificationRuleFixture({ id: 100 + index }),
    );

    const watched = Array.from({ length: limit }, (_, index) =>
      createNotificationRuleFixture({
        id: 200 + index,
        triggerType: "WATCHED_ITEM_DROPPED",
      }),
    );

    await boundary.run(
      database
        .insert(notificationTargetTable)
        .values(createNotificationTargetFixture()),
    );
    await boundary.run(
      database.insert(notificationRuleTable).values([
        ...personal,
        ...watched,
        createNotificationRuleFixture({
          id: 300,
          name: RESERVATION_REMINDER_RULE_NAME,
        }),
      ]),
    );
    await boundary.run(
      database.insert(watchedItemTable).values(
        watched.map((rule, index) => ({
          userId: "user-1",
          itemId: index + 1,
          itemName: `Item ${index + 1}`,
          world: "tempest",
          notificationRuleId: rule.id,
          updatedAt: new Date(0),
        })),
      ),
    );

    const rules = makeNotificationRuleOperations(database, {
      ensureGuildPermissions: () => Effect.void,
      rebuildJobs: () => Effect.void,
      cancelJobs: () => Effect.void,
      buildTestPayload: () => Effect.succeed({}),
      createTestJob: () => Effect.succeed(null),
      enqueueJob: () => Effect.void,
    });

    const createPersonal = rules.createUser("user-1", "account-1", {
      name: "Reminder",
      triggerType: NotificationTriggerType.SCHEDULED_MESSAGE,
      targetIds: [9],
      scheduledAt: "2099-01-01T12:00:00.000Z",
      contentTemplate: "Personal message",
    });

    await boundary.run(createPersonal);

    const refused = await boundary.run(Effect.flip(createPersonal));

    expect(refused).toBeInstanceOf(ResourceConflictError);
    expect(refused).toMatchObject({
      body: { details: { ruleLimit: limit, ruleCount: limit } },
    });
  } finally {
    await boundary.dispose();
  }
});
