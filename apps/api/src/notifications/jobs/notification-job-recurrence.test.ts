import type { NotificationRuleWithTargets } from "#src/notifications/jobs/notification-job.repository";
import { createNotificationRuleFixture } from "../../../test/notification-fixtures.js";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  setSystemTime,
} from "bun:test";
import { Effect } from "effect";
import { makeNotificationJobRecurrence } from "#src/notifications/jobs/notification-job-recurrence";
import { NotificationJobStatus } from "@lootlog/schema/notifications";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const recurringRule: NotificationRuleWithTargets = {
  ...createNotificationRuleFixture(),
  targets: [],
};

describe("notification job recurrence", () => {
  it.each([
    {
      reason: "a pending job",
      rule: recurringRule,
      statuses: [{ status: NotificationJobStatus.PENDING }],
    },
    {
      reason: "a personal digest",
      rule: { ...recurringRule, triggerType: "PERIODIC_DIGEST" as const },
      statuses: [],
    },
  ])("does not advance a cycle with $reason", async ({ rule, statuses }) => {
    let advanced = false;

    const scheduleNext = makeNotificationJobRecurrence(
      {
        findRule: () => Effect.succeed(rule),
        cycleStatuses: () => Effect.succeed(statuses),
        advance: () =>
          Effect.sync(() => {
            advanced = true;

            return true;
          }),
      },
      () => Effect.succeed(true),
      { scheduledMessage: () => ({}) },
      {
        create: () => Effect.die("no job should be created"),
        enqueue: () => Effect.die("no job should be enqueued"),
      },
    );

    await Effect.runPromise(scheduleNext(7));

    expect(advanced).toBeFalse();
  });

  it("moves a rule whose cycle was skipped to its next future occurrence", async () => {
    const advanced: Array<{ readonly from: Date; readonly to: Date }> = [];

    const scheduleNext = makeNotificationJobRecurrence(
      {
        findRule: () => Effect.succeed(recurringRule),
        cycleStatuses: () =>
          Effect.succeed([{ status: NotificationJobStatus.CANCELED }]),
        advance: (_ruleId, from, to) =>
          Effect.sync(() => {
            advanced.push({ from, to });

            return true;
          }),
      },
      () => Effect.succeed(true),
      { scheduledMessage: () => ({}) },
      {
        create: () => Effect.succeed(null),
        enqueue: () => Effect.void,
      },
    );

    await Effect.runPromise(scheduleNext(7));

    expect(advanced).toHaveLength(1);
    expect(advanced[0]?.from).toEqual(new Date("2026-09-02T12:00:00.000Z"));
    expect(advanced[0]?.to.getTime()).toBeGreaterThan(fixedNow.getTime());
  });
});
