import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  setSystemTime,
} from "bun:test";
import { createNotificationRuleFixture } from "../../../test/notification-fixtures.js";
import {
  NotificationOwnerType,
  NotificationScheduleIntervalType,
  NotificationTriggerType,
} from "@lootlog/schema/notifications";
import {
  createNotificationRuleValues,
  updateNotificationRuleValues,
} from "#src/notifications/rules/notification-rule-policy";

beforeEach(() => setSystemTime(new Date("2026-09-01T08:00:00Z")));

afterEach(() => setSystemTime());

describe("notification rule policy", () => {
  it("only enables periodic digests for an Organization and lets users disable existing unsupported rules", () => {
    const digest = {
      triggerType: "PERIODIC_DIGEST",
      targetIds: [1],
      scheduleIntervalType: "DAILY",
      scheduleTimezone: "Europe/Warsaw",
      scheduleTimeOfDay: "14:00",
    } as const;

    expect(() =>
      createNotificationRuleValues("USER", "user-1", digest),
    ).toThrow("INVALID_NOTIFICATION_SCHEDULE");

    const existing = createNotificationRuleFixture({
      triggerType: "PERIODIC_DIGEST",
    });

    const disabled = updateNotificationRuleValues("USER", existing, {
      enabled: false,
    });

    expect(disabled.enabled).toBeFalse();
    expect(() =>
      updateNotificationRuleValues("USER", disabled, { enabled: true }),
    ).toThrow("INVALID_NOTIFICATION_SCHEDULE");
    expect(
      createNotificationRuleValues("GUILD", "guild-1", digest).scheduledAt,
    ).toBeInstanceOf(Date);
  });

  it("requires a world when switching from a scheduled message to an event rule", () => {
    const message = createNotificationRuleFixture({ world: null });
    expect(() =>
      updateNotificationRuleValues("GUILD", message, {
        triggerType: "HERO_SIGHTED",
      }),
    ).toThrow("NOTIFICATION_RULE_WORLD_REQUIRED");

    const eventRule = updateNotificationRuleValues("GUILD", message, {
      triggerType: "HERO_SIGHTED",
      world: "fobos",
    });

    expect(
      updateNotificationRuleValues("GUILD", eventRule, { name: "hero" }).world,
    ).toBe("fobos");
  });

  it("rejects active schedules that cannot produce their first or next delivery", () => {
    const scheduledAt = "2026-09-06T22:30:00Z";

    for (const schedule of [
      {},
      { scheduleIntervalType: "HOURLY", scheduledAt },
      { scheduleIntervalType: "HOURLY", scheduleIntervalValue: 2 },
      { scheduleIntervalType: "DAILY", scheduledAt },
      { scheduleIntervalType: "WEEKLY", scheduleTimeOfDay: "00:30" },
      { scheduleIntervalType: "WEEKLY", scheduleWeekday: 1, scheduledAt },
    ] as const) {
      expect(() =>
        createNotificationRuleValues(NotificationOwnerType.GUILD, "guild-1", {
          triggerType: "SCHEDULED_MESSAGE",
          targetIds: [1],
          ...schedule,
        }),
      ).toThrow("INVALID_NOTIFICATION_SCHEDULE");
    }
  });

  it.each([
    { scheduleIntervalType: "ONCE", scheduledAt: "2026-09-01T09:59:59+02:00" },
    {
      scheduleIntervalType: "HOURLY",
      scheduleIntervalValue: 2,
      scheduledAt: "2026-09-01T08:00:00Z",
    },
    {
      scheduleIntervalType: "DAILY",
      scheduleTimeOfDay: "12:30",
      scheduledUntil: "2026-09-01T10:29:59Z",
    },
  ] as const)(
    "rejects an active $scheduleIntervalType rule without a future delivery inside its window",
    (schedule) => {
      expect(() =>
        createNotificationRuleValues("GUILD", "guild-1", {
          triggerType: "SCHEDULED_MESSAGE",
          targetIds: [1],
          ...schedule,
        }),
      ).toThrow("INVALID_NOTIFICATION_SCHEDULE");
    },
  );

  it("lets a completed message be renamed and disabled but requires a future start to reactivate it", () => {
    const completed = createNotificationRuleFixture({
      scheduleIntervalType: "ONCE",
      scheduledAt: new Date("2026-08-31T12:00:00Z"),
    });

    expect(
      updateNotificationRuleValues("USER", completed, { name: "Sent" }),
    ).toMatchObject({
      name: "Sent",
      scheduledAt: completed.scheduledAt,
    });

    const disabled = updateNotificationRuleValues("USER", completed, {
      enabled: false,
    });

    expect(disabled.enabled).toBeFalse();
    expect(() =>
      updateNotificationRuleValues("USER", disabled, { enabled: true }),
    ).toThrow("INVALID_NOTIFICATION_SCHEDULE");
  });

  it("checks a partial end date against the saved start, including the last allowed instant", () => {
    const start = "2026-09-02T12:00:00Z";

    const hourly = createNotificationRuleFixture({
      scheduleIntervalType: "HOURLY",
      scheduleIntervalValue: 3,
      scheduledAt: new Date(start),
    });

    expect(() =>
      updateNotificationRuleValues("USER", hourly, {
        scheduledUntil: "2026-09-02T11:59:59Z",
      }),
    ).toThrow("INVALID_NOTIFICATION_SCHEDULE");
    expect(
      updateNotificationRuleValues("USER", hourly, { scheduledUntil: start })
        .scheduledUntil,
    ).toEqual(new Date(start));
  });

  it("allows disabling an incomplete saved schedule and requires a complete schedule to re-enable it", () => {
    const incomplete = createNotificationRuleFixture({
      scheduleIntervalType: "WEEKLY",
      scheduleWeekday: null,
    });

    const disabled = updateNotificationRuleValues("GUILD", incomplete, {
      enabled: false,
    });

    expect(disabled.enabled).toBeFalse();
    expect(() =>
      updateNotificationRuleValues("GUILD", disabled, { enabled: true }),
    ).toThrow("INVALID_NOTIFICATION_SCHEDULE");
    expect(
      updateNotificationRuleValues("GUILD", disabled, {
        enabled: true,
        scheduleWeekday: 0,
      }).scheduleWeekday,
    ).toBe(0);
  });

  it("checks an explicit weekly start against the local weekday, including a partial update", () => {
    const scheduledAt = "2026-09-13T22:30:00Z";

    const schedule = {
      triggerType: "SCHEDULED_MESSAGE",
      targetIds: [1],
      scheduleIntervalType: "WEEKLY",
      scheduleTimeOfDay: "00:30",
      scheduleWeekday: 1,
      scheduledAt,
    } as const;

    expect(() =>
      createNotificationRuleValues("GUILD", "guild-1", {
        ...schedule,
        scheduleWeekday: 0,
      }),
    ).toThrow("INVALID_NOTIFICATION_SCHEDULE");
    const monday = createNotificationRuleValues("GUILD", "guild-1", schedule);
    expect(monday.scheduledAt).toEqual(new Date(scheduledAt));
    expect(() =>
      updateNotificationRuleValues("GUILD", monday, {
        scheduledAt: "2026-09-13T21:30:00Z",
      }),
    ).toThrow("INVALID_NOTIFICATION_SCHEDULE");
    expect(
      updateNotificationRuleValues("GUILD", monday, { name: "same schedule" })
        .scheduledAt,
    ).toEqual(new Date(scheduledAt));
    expect(
      updateNotificationRuleValues("GUILD", monday, { scheduleWeekday: 0 })
        .scheduledAt,
    ).toEqual(new Date("2026-09-05T22:30:00Z"));
  });

  it("replaces an old one-time start with the next occurrence of a daily schedule", () => {
    const values = updateNotificationRuleValues(
      NotificationOwnerType.GUILD,
      createNotificationRuleFixture({
        scheduleIntervalType: "ONCE",
        scheduledAt: new Date("2099-09-02T10:00:00.000Z"),
        scheduleTimeOfDay: null,
      }),
      { scheduleIntervalType: "DAILY", scheduleTimeOfDay: "12:30" },
    );

    expect(values.scheduledAt).toEqual(new Date("2026-09-01T10:30:00.000Z"));
    expect(values.scheduleIntervalValue).toBeNull();
  });

  it("reschedules a weekly rule when the visible weekday and time change", () => {
    const values = updateNotificationRuleValues(
      NotificationOwnerType.GUILD,
      createNotificationRuleFixture({
        scheduleIntervalType: "WEEKLY",
        scheduleWeekday: 3,
        scheduledAt: new Date("2026-09-02T10:00:00.000Z"),
      }),
      { scheduleWeekday: 2, scheduleTimeOfDay: "14:00" },
    );

    expect(values.scheduledAt).toEqual(new Date("2026-09-01T12:00:00.000Z"));
  });

  it("removes recurring limits when changing to a one-time message", () => {
    const values = updateNotificationRuleValues(
      NotificationOwnerType.GUILD,
      createNotificationRuleFixture({
        scheduleIntervalType: "WEEKLY",
        scheduleWeekday: 3,
        scheduledUntil: new Date("2026-09-03T10:00:00.000Z"),
      }),
      {
        scheduleIntervalType: "ONCE",
        scheduledAt: "2099-09-02T10:00:00.000Z",
      },
    );

    expect(values).toMatchObject({
      scheduledAt: new Date("2099-09-02T10:00:00.000Z"),
      scheduledUntil: null,
      scheduleWeekday: null,
      scheduleTimeOfDay: null,
      scheduleIntervalValue: null,
    });
  });

  it("applies the canonical guild timezone to scheduled messages", () => {
    const values = createNotificationRuleValues(
      NotificationOwnerType.GUILD,
      "guild-1",
      {
        triggerType: NotificationTriggerType.SCHEDULED_MESSAGE,
        scheduledAt: "2026-09-02T12:00:00.000Z",
        targetIds: [1],
      },
    );

    expect(values.guildId).toBe("guild-1");
    expect(values.world).toBeNull();
    expect(values.scheduleTimezone).toBe("Europe/Warsaw");
  });

  it("rejects a recurring user schedule without a timezone", () => {
    expect(() =>
      createNotificationRuleValues(NotificationOwnerType.USER, "user-1", {
        triggerType: NotificationTriggerType.SCHEDULED_MESSAGE,
        scheduleIntervalType: NotificationScheduleIntervalType.DAILY,
        scheduleTimeOfDay: "12:00",
        targetIds: [1],
      }),
    ).toThrow();
  });

  it("keeps system rule names out of user-supplied rules, which would escape the plan's rule limit", () => {
    const reserved = "__system:reservation-reminder__";

    expect(() =>
      createNotificationRuleValues(NotificationOwnerType.USER, "user-1", {
        triggerType: NotificationTriggerType.SCHEDULED_MESSAGE,
        scheduledAt: "2026-09-02T12:00:00.000Z",
        targetIds: [1],
        name: reserved,
      }),
    ).toThrow("NOTIFICATION_RULE_NAME_RESERVED");

    const userRule = createNotificationRuleFixture({ name: "my rule" });

    expect(() =>
      updateNotificationRuleValues(NotificationOwnerType.USER, userRule, {
        name: reserved,
      }),
    ).toThrow("NOTIFICATION_RULE_NAME_RESERVED");

    const systemRule = createNotificationRuleFixture({ name: reserved });

    expect(
      updateNotificationRuleValues(NotificationOwnerType.USER, systemRule, {
        name: reserved,
        enabled: false,
      }).name,
    ).toBe(reserved);
  });

  it("limits timer and template NPC selections together and replaces the previous selection", () => {
    const timerRule = createNotificationRuleFixture({
      triggerType: NotificationTriggerType.TIMER_BEFORE_SPAWN,
      world: "fobos",
      filters: { npcIds: [313_103] },
      scheduleStrategy: "SPAWN_WINDOW_RELATIVE",
      scheduleAnchor: "MIN_SPAWN",
      scheduleOffsetMinutes: 5,
      scheduledAt: null,
    });

    expect(() =>
      updateNotificationRuleValues(NotificationOwnerType.GUILD, timerRule, {
        npcIds: [1, 2, 3],
        npcTemplateIds: [4, 5, 6],
      }),
    ).toThrow("NOTIFICATION_RULE_MAX_NPCS_EXCEEDED");

    expect(
      updateNotificationRuleValues(NotificationOwnerType.GUILD, timerRule, {
        npcTemplateIds: [257_636, 257_636],
      }).filters,
    ).toEqual({ npcTemplateIds: [257_636] });
  });

  it("updates loot filters independently and allows disabling discussion threads", () => {
    const rule = createNotificationRuleFixture({
      triggerType: NotificationTriggerType.GUILD_LOOT_DROPPED,
      filters: {
        rarities: ["legendary"],
        npcTypes: ["HERO"],
        createThread: true,
      },
    });

    for (const patch of [
      { rarities: [] },
      { npcTypes: ["ELITE2"] },
      { createThread: false },
    ]) {
      const updated = updateNotificationRuleValues(
        NotificationOwnerType.GUILD,
        rule,
        patch,
      );

      expect(updated.filters).toEqual({
        rarities: ["legendary"],
        npcTypes: ["HERO"],
        createThread: true,
        ...patch,
      });
    }
  });

  it("preserves fields omitted by an update", () => {
    const values = updateNotificationRuleValues(
      NotificationOwnerType.USER,
      {
        triggerType: NotificationTriggerType.WATCHED_ITEM_DROPPED,
        world: "fobos",
        name: "rare loot",
        filters: { itemIds: [10] },
        contentTemplate: "template",
        scheduleStrategy: null,
        scheduleAnchor: null,
        scheduleOffsetMinutes: null,
        scheduledAt: null,
        scheduleIntervalType: null,
        scheduleIntervalValue: null,
        scheduleWeekday: null,
        scheduleTimeOfDay: null,
        scheduledUntil: null,
        scheduleTimezone: null,
        enabled: true,
        dedupeWindowSeconds: 0,
      },
      { enabled: false },
    );

    expect(values).toMatchObject({
      world: "fobos",
      name: "rare loot",
      filters: { itemIds: [10] },
      contentTemplate: "template",
      enabled: false,
    });
  });
});
