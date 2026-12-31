import { describe, expect, it } from "bun:test";
import { Schema } from "effect";
import {
  CreateNotificationRuleRequest,
  UpdateNotificationRuleRequest,
} from "./schemas.js";

describe("notification rule contracts", () => {
  it("requires world and NPC targeting for applicable rules while allowing scheduled messages without a world", () => {
    const decode = Schema.decodeUnknownSync(CreateNotificationRuleRequest);
    expect(
      decode({
        triggerType: "SCHEDULED_MESSAGE",
        targetIds: [1],
        scheduledAt: "2026-09-04T12:00:00+02:00",
      }),
    ).toMatchObject({
      triggerType: "SCHEDULED_MESSAGE",
      targetIds: [1],
      scheduledAt: "2026-09-04T12:00:00+02:00",
    });
    expect(() =>
      decode({ triggerType: "NPC_SPAWNED", targetIds: [1] }),
    ).toThrow();
    expect(() =>
      decode({ triggerType: "NPC_SPAWNED", world: "  ", targetIds: [1] }),
    ).toThrow("NOTIFICATION_RULE_WORLD_REQUIRED");
    expect(() =>
      decode({
        triggerType: "NPC_SPAWNED",
        world: "world",
        npcIds: [],
        targetIds: [1],
      }),
    ).toThrow();
    expect(() =>
      decode({ triggerType: "SCHEDULED_MESSAGE", targetIds: [1, 2, 3, 4] }),
    ).toThrow();
    expect(() =>
      decode({ triggerType: "SCHEDULED_MESSAGE", targetIds: ["1"] }),
    ).toThrow();
  });

  it("accepts only valid 24-hour times on creation and updates", () => {
    const create = Schema.decodeUnknownSync(CreateNotificationRuleRequest);
    const update = Schema.decodeUnknownSync(UpdateNotificationRuleRequest);

    const rule = {
      triggerType: "SCHEDULED_MESSAGE",
      scheduleIntervalType: "DAILY",
      targetIds: [1],
    };

    expect(
      create({ ...rule, scheduleTimeOfDay: "00:00" }).scheduleTimeOfDay,
    ).toBe("00:00");
    expect(update({ scheduleTimeOfDay: "23:59" }).scheduleTimeOfDay).toBe(
      "23:59",
    );

    for (const scheduleTimeOfDay of ["24:00", "23:60", "99:99"]) {
      expect(() => create({ ...rule, scheduleTimeOfDay })).toThrow();
      expect(() => update({ scheduleTimeOfDay })).toThrow();
    }
  });

  it("allows a partial rule update but rejects blank world and out-of-range schedule values", () => {
    const decode = Schema.decodeUnknownSync(UpdateNotificationRuleRequest);
    expect(decode({ enabled: false, unsupported: true })).toEqual({
      enabled: false,
    });
    expect(() => decode({ world: "  " })).toThrow();
    expect(() => decode({ scheduleWeekday: 7 })).toThrow();
    expect(() => decode({ scheduleOffsetMinutes: 1441 })).toThrow();
  });
});
