import i18n from "@/i18n/config";
import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import {
  CreateNotificationRuleDtoScheduleAnchor as NotificationScheduleAnchor,
  CreateNotificationRuleDtoScheduleIntervalType as NotificationScheduleIntervalType,
  CreateNotificationRuleDtoTriggerType as NotificationTriggerType,
  type CreateNotificationRuleDtoTriggerType,
  type NotificationRuleResponseDto,
} from "@lootlog/client/main";
import { getNotificationFieldVisibility } from "./notification-field-visibility";
import {
  getGuildNotificationRuleNpcIds,
  getGuildNotificationRuleTargetIds,
} from "./notification-settings.utils";
import {
  formatDateTimeLocalInputValue,
  parseDateTimeLocalInputToIsoString,
} from "./notification-schedule-time.utils";
import {
  ALL_WORLDS_VALUE,
  type RuleFormValues,
} from "./notification-rule-form.schema";

const templatePath = (
  triggerType: CreateNotificationRuleDtoTriggerType,
  key: string,
) => `settings.notifications.templateEditor.templates.${triggerType}.${key}`;

export const getTemplatePresets = (
  triggerType: CreateNotificationRuleDtoTriggerType = NotificationTriggerType.TIMER_BEFORE_SPAWN,
) =>
  ["simple", "detailed", "minimal"].flatMap((key) => {
    const path = templatePath(triggerType, key);

    if (!i18n.exists(path)) return [];

    return [
      {
        key,
        label: i18n.t(`settings.notifications.templateEditor.presets.${key}`),
        value: i18n.t(path, { skipInterpolation: true }),
      },
    ];
  });

export const getDefaultContentTemplate = (
  triggerType: CreateNotificationRuleDtoTriggerType,
) => i18n.t(templatePath(triggerType, "simple"), { skipInterpolation: true });

export const getEmptyRuleFormValues = (): RuleFormValues => ({
  name: "",
  triggerType: NotificationTriggerType.TIMER_BEFORE_SPAWN,
  world: ALL_WORLDS_VALUE,
  npcIds: [],
  manualNpcEntry: false,
  manualNpcIds: "",
  contentTemplate: getDefaultContentTemplate(
    NotificationTriggerType.TIMER_BEFORE_SPAWN,
  ),
  scheduleAnchor: NotificationScheduleAnchor.MIN_SPAWN,
  scheduleOffsetMinutes: "0",
  scheduledAt: "",
  scheduleIntervalType: NotificationScheduleIntervalType.ONCE,
  scheduleIntervalValue: "",
  scheduleTimeOfDay: "",
  scheduleWeekday: "",
  scheduledUntil: "",
  rarities: [],
  npcTypes: [],
  createThread: false,
  targetIds: [],
  enabled: true,
});

const getScheduledUntilPayload = (
  values: RuleFormValues,
  isRecurring: boolean,
  savedScheduledUntil: string | null | undefined,
) => {
  if (!isRecurring) return undefined;

  const scheduledUntil = parseDateTimeLocalInputToIsoString(
    values.scheduledUntil,
    MARGONEM_TIME_ZONE,
  );

  if (scheduledUntil) return scheduledUntil;

  return savedScheduledUntil ? null : undefined;
};

export const getScheduledMessagePayload = (
  values: RuleFormValues,
  savedScheduledUntil: string | null | undefined,
) => {
  const visibleFields = getNotificationFieldVisibility(
    values.triggerType,
    values.scheduleIntervalType ?? NotificationScheduleIntervalType.ONCE,
  );

  return {
    scheduledAt: visibleFields.showScheduledAtField
      ? parseDateTimeLocalInputToIsoString(
          values.scheduledAt,
          MARGONEM_TIME_ZONE,
        )
      : undefined,
    scheduleIntervalType:
      values.scheduleIntervalType ?? NotificationScheduleIntervalType.ONCE,
    scheduleIntervalValue:
      visibleFields.showIntervalValueField && values.scheduleIntervalValue
        ? Number(values.scheduleIntervalValue)
        : undefined,
    scheduleTimeOfDay: visibleFields.showTimeOfDayField
      ? values.scheduleTimeOfDay || undefined
      : undefined,
    scheduleWeekday:
      visibleFields.showWeekdayField && values.scheduleWeekday !== ""
        ? Number(values.scheduleWeekday)
        : undefined,
    scheduledUntil: getScheduledUntilPayload(
      values,
      visibleFields.isRecurring,
      savedScheduledUntil,
    ),
    scheduleTimezone: MARGONEM_TIME_ZONE,
  };
};

const stringifyNullable = (value: number | null | undefined, fallback = "") =>
  value === null || value === undefined ? fallback : String(value);

const formatRuleDate = (value: string | null, timezone: string | null) =>
  value
    ? formatDateTimeLocalInputValue(value, timezone ?? MARGONEM_TIME_ZONE)
    : "";

export const getRuleFormDefaultValues = (
  rule: NotificationRuleResponseDto | undefined,
): RuleFormValues => {
  if (!rule) {
    return getEmptyRuleFormValues();
  }

  const triggerType =
    rule.triggerType ?? NotificationTriggerType.TIMER_BEFORE_SPAWN;

  const npcIds = getGuildNotificationRuleNpcIds(rule);

  return {
    name: rule.name ?? "",
    triggerType,
    world: rule.world ?? ALL_WORLDS_VALUE,
    npcIds,
    manualNpcEntry: false,
    manualNpcIds: "",
    contentTemplate:
      rule.contentTemplate ?? getDefaultContentTemplate(triggerType),
    scheduleAnchor: rule.scheduleAnchor ?? NotificationScheduleAnchor.MIN_SPAWN,
    scheduleOffsetMinutes: stringifyNullable(rule.scheduleOffsetMinutes, "0"),
    scheduledAt: formatRuleDate(rule.scheduledAt, rule.scheduleTimezone),
    scheduleIntervalType:
      rule.scheduleIntervalType ?? NotificationScheduleIntervalType.ONCE,
    scheduleIntervalValue: stringifyNullable(rule.scheduleIntervalValue),
    scheduleTimeOfDay: rule.scheduleTimeOfDay ?? "",
    scheduleWeekday: stringifyNullable(rule.scheduleWeekday),
    scheduledUntil: formatRuleDate(rule.scheduledUntil, rule.scheduleTimezone),
    npcLevelMin: rule.filters?.npcLevelMin,
    npcLevelMax: rule.filters?.npcLevelMax,
    rarities: Array.isArray(rule.filters?.rarities)
      ? [...rule.filters.rarities]
      : [],
    npcTypes: Array.isArray(rule.filters?.npcTypes)
      ? [...rule.filters.npcTypes]
      : [],
    createThread: Boolean(rule.filters?.createThread),
    targetIds: getGuildNotificationRuleTargetIds(rule),
    enabled: rule.enabled ?? true,
  };
};
