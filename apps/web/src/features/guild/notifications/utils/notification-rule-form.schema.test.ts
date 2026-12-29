import type { TOptions } from "i18next";
import { describe, expect, it } from "vitest";
import {
  NotificationScheduleAnchor,
  NotificationTriggerType,
} from "@lootlog/schema/notifications";
import {
  ALL_WORLDS_VALUE,
  ruleFormSchema,
} from "./notification-rule-form.schema";

const t = (key: string, options?: TOptions) =>
  options?.count ? `${key}:${options.count}` : key;

const validate = (
  maxNpcCount: number,
  values: Parameters<
    ReturnType<typeof ruleFormSchema>["~standard"]["validate"]
  >[0],
) => {
  const result = ruleFormSchema(t, maxNpcCount)["~standard"].validate(values);

  if (result instanceof Promise) throw new Error("Expected sync validation");

  return result;
};

const createBaseTimerFormValues = () => ({
  name: "",
  triggerType: NotificationTriggerType.TIMER_BEFORE_SPAWN,
  world: "Berufs",
  npcIds: ["101"],
  manualNpcEntry: false,
  manualNpcIds: "",
  contentTemplate: "test",
  scheduleAnchor: NotificationScheduleAnchor.MIN_SPAWN,
  scheduleOffsetMinutes: "0",
  scheduledAt: "",
  scheduleIntervalType: undefined,
  scheduleIntervalValue: "",
  scheduleTimeOfDay: "",
  scheduleWeekday: "",
  scheduledUntil: "",
  targetIds: ["1"],
  enabled: true,
});

describe("ruleFormSchema", () => {
  it("requires a delivery time for a daily digest and accepts the corrected schedule", () => {
    const digest = {
      ...createBaseTimerFormValues(),
      triggerType: NotificationTriggerType.PERIODIC_DIGEST,
      scheduleIntervalType: "DAILY",
      npcIds: [],
    };

    expect(validate(5, digest).issues ?? []).toContainEqual(
      expect.objectContaining({ path: ["scheduleTimeOfDay"] }),
    );
    expect(
      validate(5, { ...digest, scheduleTimeOfDay: "20:30" }).issues,
    ).toBeUndefined();
  });

  it("reports missing content and targets alongside an invalid level", () => {
    const result = validate(5, {
      ...createBaseTimerFormValues(),
      contentTemplate: " ",
      targetIds: [],
      npcLevelMin: 1.5,
    });

    expect(result.issues?.map((issue) => issue.path)).toEqual(
      expect.arrayContaining([
        ["npcLevelMin"],
        ["contentTemplate"],
        ["targetIds"],
      ]),
    );
  });

  it.each([
    ["", "manualNpcIdsRequired"],
    ["101, abc", "manualNpcIdsInvalid"],
    ["101, 202, 303", "maxNpcCount:2"],
  ])(
    "reports %s as invalid manual NPC input with %s",
    (manualNpcIds, issue) => {
      const rule = {
        ...createBaseTimerFormValues(),
        manualNpcEntry: true,
        npcIds: [],
        manualNpcIds,
      };

      expect(validate(2, rule).issues).toEqual([
        expect.objectContaining({
          path: ["manualNpcIds"],
          message: `settings.notifications.validation.${issue}`,
        }),
      ]);
    },
  );

  it("accepts a timer rule for all worlds so saved all-world rules stay editable", () => {
    const result = validate(5, {
      ...createBaseTimerFormValues(),
      world: ALL_WORLDS_VALUE,
    });

    expect(result.issues).toBeUndefined();
  });

  it("rejects a hero sighting rule whose level range is reversed", () => {
    const heroRule = {
      ...createBaseTimerFormValues(),
      triggerType: NotificationTriggerType.HERO_SIGHTED,
      npcIds: [],
    };

    const reversed = validate(5, {
      ...heroRule,
      npcLevelMin: 300,
      npcLevelMax: 250,
    });

    expect(reversed.issues).toEqual([
      expect.objectContaining({
        path: ["npcLevelMax"],
        message: "settings.notifications.validation.npcLevelOrder",
      }),
    ]);
    expect(
      validate(5, { ...heroRule, npcLevelMin: 300 }).issues,
    ).toBeUndefined();
  });

  it("asks a loot draw rule for one world, and nothing about monsters", () => {
    const drawRule = {
      ...createBaseTimerFormValues(),
      triggerType: NotificationTriggerType.LOOT_DRAW_RESOLVED,
      npcIds: [],
    };

    expect(
      validate(5, { ...drawRule, world: ALL_WORLDS_VALUE }).issues,
    ).toEqual([
      expect.objectContaining({
        path: ["world"],
        message: "settings.notifications.validation.worldRequired",
      }),
    ]);
    expect(validate(5, drawRule).issues).toBeUndefined();
  });
});
