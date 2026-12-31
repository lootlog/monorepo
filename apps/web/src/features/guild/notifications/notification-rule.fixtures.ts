import type { NotificationRuleResponseDto } from "@lootlog/client/main";

export const testTrigger = {
  limit: 5,
  used: 0,
  remaining: 5,
  windowSeconds: 60,
  nextAvailableAt: null,
};

export const scheduledRule = {
  id: 1,
  ownerType: "GUILD",
  ownerId: "test-org",
  guildId: "test-org",
  world: null,
  name: "Original rule",
  triggerType: "SCHEDULED_MESSAGE",
  filters: null,
  contentTemplate: "Original message",
  scheduleStrategy: "FIXED_DATETIME",
  scheduleAnchor: null,
  scheduleOffsetMinutes: null,
  scheduledAt: "2099-09-02T10:00:00.000Z",
  scheduleIntervalType: "ONCE",
  scheduleIntervalValue: null,
  scheduleWeekday: null,
  scheduleTimeOfDay: null,
  scheduledUntil: null,
  scheduleTimezone: "Europe/Warsaw",
  enabled: true,
  dedupeWindowSeconds: 0,
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  targets: [],
} satisfies NotificationRuleResponseDto;

export const ruleLimits = {
  ruleLimit: 10,
  ruleCount: 2,
  maxNpcsPerRule: 10,
  testTriggerLimit: testTrigger.limit,
  testTriggerWindowSeconds: testTrigger.windowSeconds,
};
