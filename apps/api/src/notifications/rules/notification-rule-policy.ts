import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import type {
  CreateNotificationRuleRequest,
  UpdateNotificationRuleRequest,
} from "#src/contracts/notifications/schemas";
import { Error as NotificationError } from "#src/notifications/error";
import {
  isJsonObject,
  type JsonObject,
  type JsonValue,
} from "#src/database/json";
import {
  NotificationOwnerType,
  NotificationScheduleAnchor,
  NotificationScheduleIntervalType,
  NotificationScheduleStrategy,
  NotificationTriggerType,
  type NotificationOwnerType as NotificationOwnerTypeValue,
  type NotificationScheduleAnchor as NotificationScheduleAnchorValue,
  type NotificationScheduleIntervalType as NotificationScheduleIntervalTypeValue,
  type NotificationScheduleStrategy as NotificationScheduleStrategyValue,
  type NotificationTriggerType as NotificationTriggerTypeValue,
} from "@lootlog/schema/notifications";
import {
  calculateFirstOccurrenceInTimeZone,
  isRecurringScheduleInterval,
  isValidTimeZone,
} from "#src/notifications/rules/notification-schedule-time";
import { InvalidRequestError } from "@lootlog/protocol/http/errors";

const MAX_NPCS_PER_RULE = 5;

const SYSTEM_RULE_NAME_PREFIX = "__system:";

type RuleInput = CreateNotificationRuleRequest | UpdateNotificationRuleRequest;

type ExistingRule = {
  readonly triggerType: NotificationTriggerTypeValue;
  readonly world: string | null;
  readonly name: string | null;
  readonly filters: JsonValue;
  readonly contentTemplate: string | null;
  readonly scheduleStrategy: NotificationScheduleStrategyValue | null;
  readonly scheduleAnchor: NotificationScheduleAnchorValue | null;
  readonly scheduleOffsetMinutes: number | null;
  readonly scheduledAt: Date | null;
  readonly scheduleIntervalType: NotificationScheduleIntervalTypeValue | null;
  readonly scheduleIntervalValue: number | null;
  readonly scheduleWeekday: number | null;
  readonly scheduleTimeOfDay: string | null;
  readonly scheduledUntil: Date | null;
  readonly scheduleTimezone: string | null;
  readonly enabled: boolean;
  readonly dedupeWindowSeconds: number;
};

const firstNonNullish = <T>(
  fallback: T,
  ...values: Array<T | null | undefined>
): T =>
  values.find((value): value is T => value !== null && value !== undefined) ??
  fallback;

const requestedRuleName = (
  name: string | null | undefined,
  existingName: string | null = null,
) => {
  if (name?.startsWith(SYSTEM_RULE_NAME_PREFIX) && name !== existingName) {
    throw new InvalidRequestError({
      code: NotificationError.NOTIFICATION_RULE_NAME_RESERVED,
    });
  }

  return name ?? null;
};

const isScheduledMessage = (triggerType: NotificationTriggerTypeValue) =>
  triggerType === NotificationTriggerType.SCHEDULED_MESSAGE ||
  triggerType === NotificationTriggerType.PERIODIC_DIGEST;

const validateNpcSelection = (data: RuleInput) => {
  const npcIds = new Set<number>();

  if (data.npcId !== undefined && data.npcId !== null) npcIds.add(data.npcId);

  for (const npcId of data.npcIds ?? []) npcIds.add(npcId);

  const templateIds = new Set(data.npcTemplateIds ?? []);

  if (npcIds.size + templateIds.size > MAX_NPCS_PER_RULE) {
    throw new InvalidRequestError({
      code: NotificationError.NOTIFICATION_RULE_MAX_NPCS_EXCEEDED,
      details: { maxNpcsPerRule: MAX_NPCS_PER_RULE },
    });
  }
};

const buildFilters = (data: RuleInput): JsonObject => {
  const filters: JsonObject = {};

  if (data.npcId !== undefined) filters.npcId = data.npcId;

  if (data.npcIds !== undefined) filters.npcIds = [...data.npcIds];

  if (data.npcTemplateIds !== undefined)
    filters.npcTemplateIds = [...new Set(data.npcTemplateIds)];

  if (data.itemId !== undefined) filters.itemId = data.itemId;

  if (data.itemIds !== undefined) filters.itemIds = [...data.itemIds];

  const npcLevelMin = data.npcLevelMin ?? undefined;
  const npcLevelMax = data.npcLevelMax ?? undefined;

  if (npcLevelMin !== undefined) filters.npcLevelMin = npcLevelMin;

  if (npcLevelMax !== undefined) filters.npcLevelMax = npcLevelMax;

  if (data.rarities !== undefined) filters.rarities = [...data.rarities];

  if (data.npcTypes !== undefined) filters.npcTypes = [...data.npcTypes];

  if (data.createThread !== undefined) filters.createThread = data.createThread;

  return filters;
};

const normalizeContentTemplate = (value?: string | null) => {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : null;
};

const scheduleConfig = (
  triggerType: NotificationTriggerTypeValue,
  data: RuleInput,
  existing?: ExistingRule,
) => {
  if (isScheduledMessage(triggerType)) {
    return {
      scheduleStrategy: NotificationScheduleStrategy.FIXED_DATETIME,
      scheduleAnchor: null,
      scheduleOffsetMinutes: null,
    };
  }

  if (triggerType !== NotificationTriggerType.TIMER_BEFORE_SPAWN) {
    return {
      scheduleStrategy: null,
      scheduleAnchor: null,
      scheduleOffsetMinutes: null,
    };
  }

  const strategy = data.scheduleStrategy ?? existing?.scheduleStrategy ?? null;
  const anchor = data.scheduleAnchor ?? existing?.scheduleAnchor ?? null;

  const offset =
    data.scheduleOffsetMinutes ?? existing?.scheduleOffsetMinutes ?? null;

  if (strategy !== NotificationScheduleStrategy.SPAWN_WINDOW_RELATIVE) {
    throw new InvalidRequestError({
      code: NotificationError.TIMER_NOTIFICATION_REQUIRES_SPAWN_WINDOW_RELATIVE_STRATEGY,
    });
  }

  if (
    anchor !== NotificationScheduleAnchor.MIN_SPAWN &&
    anchor !== NotificationScheduleAnchor.MAX_SPAWN
  ) {
    throw new InvalidRequestError({
      code: NotificationError.TIMER_NOTIFICATION_REQUIRES_VALID_SCHEDULE_ANCHOR,
    });
  }

  if (offset === null || offset < 0) {
    throw new InvalidRequestError({
      code: NotificationError.TIMER_NOTIFICATION_REQUIRES_NON_NEGATIVE_SCHEDULE_OFFSET,
    });
  }

  return {
    scheduleStrategy: strategy,
    scheduleAnchor: anchor,
    scheduleOffsetMinutes: offset,
  };
};

const scheduleTimezone = (
  ownerType: NotificationOwnerTypeValue,
  provided?: string | null,
  existing?: string | null,
) => {
  const normalized = provided?.trim() ?? "";

  if (normalized.length > 0) {
    if (!isValidTimeZone(normalized)) {
      throw new InvalidRequestError({
        code: NotificationError.INVALID_NOTIFICATION_SCHEDULE_TIMEZONE,
      });
    }

    return normalized;
  }

  return (
    existing ??
    (ownerType === NotificationOwnerType.GUILD ? MARGONEM_TIME_ZONE : null)
  );
};

const scheduledUntil = (data: RuleInput, existing?: ExistingRule) => {
  if (!Object.hasOwn(data, "scheduledUntil")) {
    return existing?.scheduledUntil ?? null;
  }

  return data.scheduledUntil ? new Date(data.scheduledUntil) : null;
};

const firstScheduledOccurrence = (options: {
  readonly data: RuleInput;
  readonly existing?: ExistingRule;
  readonly intervalType: NotificationScheduleIntervalTypeValue;
  readonly timeOfDay: string | null;
  readonly weekday: number | null;
  readonly timezone: string | null;
}) => {
  if (options.data.scheduledAt) return new Date(options.data.scheduledAt);

  const existing = options.existing;
  const scheduledAt = existing?.scheduledAt ?? null;

  if (
    !isRecurringScheduleInterval(options.intervalType) ||
    !options.timeOfDay ||
    !options.timezone
  ) {
    return scheduledAt;
  }

  if (
    scheduledAt &&
    scheduledAt.getTime() > Date.now() &&
    existing?.scheduleIntervalType === options.intervalType &&
    existing.scheduleTimeOfDay === options.timeOfDay &&
    existing.scheduleWeekday === options.weekday &&
    existing.scheduleTimezone === options.timezone
  ) {
    return scheduledAt;
  }

  return calculateFirstOccurrenceInTimeZone({
    intervalType: options.intervalType,
    timeOfDay: options.timeOfDay,
    weekday: options.weekday,
    timeZone: options.timezone,
  });
};

const scheduledMessageFields = (
  ownerType: NotificationOwnerTypeValue,
  data: RuleInput | null,
  existing?: ExistingRule,
) => {
  if (!data) {
    return {
      scheduledAt: null,
      scheduleIntervalType: null,
      scheduleIntervalValue: null,
      scheduleWeekday: null,
      scheduleTimeOfDay: null,
      scheduledUntil: null,
      scheduleTimezone: null,
    };
  }

  const intervalType = firstNonNullish(
    NotificationScheduleIntervalType.ONCE,
    data.scheduleIntervalType,
    existing?.scheduleIntervalType,
  );

  const intervalValue =
    intervalType === NotificationScheduleIntervalType.HOURLY
      ? firstNonNullish<number | null>(
          null,
          data.scheduleIntervalValue,
          existing?.scheduleIntervalValue,
        )
      : null;

  const weekday =
    intervalType === NotificationScheduleIntervalType.WEEKLY
      ? firstNonNullish<number | null>(
          null,
          data.scheduleWeekday,
          existing?.scheduleWeekday,
        )
      : null;

  const timeOfDay = isRecurringScheduleInterval(intervalType)
    ? firstNonNullish<string | null>(
        null,
        data.scheduleTimeOfDay,
        existing?.scheduleTimeOfDay,
      )
    : null;

  const until =
    intervalType === NotificationScheduleIntervalType.ONCE
      ? null
      : scheduledUntil(data, existing);

  const timezone = scheduleTimezone(
    ownerType,
    data.scheduleTimezone,
    existing?.scheduleTimezone,
  );

  if (
    ownerType === NotificationOwnerType.USER &&
    isRecurringScheduleInterval(intervalType) &&
    !timezone
  ) {
    throw new InvalidRequestError({
      code: NotificationError.RECURRING_USER_SCHEDULED_MESSAGES_REQUIRE_TIMEZONE,
    });
  }

  const scheduledAt = firstScheduledOccurrence({
    data,
    existing,
    intervalType,
    timeOfDay,
    weekday,
    timezone,
  });

  return {
    scheduledAt,
    scheduleIntervalType: intervalType,
    scheduleIntervalValue: intervalValue,
    scheduleWeekday: weekday,
    scheduleTimeOfDay: timeOfDay,
    scheduledUntil: until,
    scheduleTimezone: timezone,
  };
};

export const createNotificationRuleValues = (
  ownerType: NotificationOwnerTypeValue,
  ownerId: string,
  data: CreateNotificationRuleRequest,
) => {
  const triggerType = data.triggerType;
  const scheduled = isScheduledMessage(triggerType);

  if (!scheduled) validateNpcSelection(data);

  return {
    ownerType,
    ownerId,
    triggerType,
    guildId: ownerType === NotificationOwnerType.GUILD ? ownerId : null,
    world: scheduled ? null : (data.world ?? null),
    name: requestedRuleName(data.name),
    filters: scheduled ? null : buildFilters(data),
    contentTemplate: normalizeContentTemplate(data.contentTemplate),
    ...scheduleConfig(triggerType, data),
    ...scheduledMessageFields(ownerType, scheduled ? data : null),
    enabled: data.enabled ?? true,
    dedupeWindowSeconds: 0,
  };
};

const updatedFilters = (
  data: UpdateNotificationRuleRequest,
  existing: ExistingRule,
) => {
  const hasFilterUpdate =
    data.npcId !== undefined ||
    data.npcIds !== undefined ||
    data.npcTemplateIds !== undefined ||
    data.itemId !== undefined ||
    data.itemIds !== undefined ||
    data.npcLevelMin !== undefined ||
    data.npcLevelMax !== undefined;

  const patch = buildFilters(data);

  if (
    hasFilterUpdate ||
    (data.triggerType !== undefined &&
      data.triggerType !== existing.triggerType)
  )
    return patch;

  if (Object.keys(patch).length === 0) return existing.filters;

  if (!isJsonObject(existing.filters)) return patch;

  return { ...existing.filters, ...patch };
};

export const updateNotificationRuleValues = (
  ownerType: NotificationOwnerTypeValue,
  existing: ExistingRule,
  data: UpdateNotificationRuleRequest,
) => {
  const triggerType = data.triggerType ?? existing.triggerType;
  const scheduled = isScheduledMessage(triggerType);

  if (!scheduled) validateNpcSelection(data);

  let world = existing.world;
  let filters = existing.filters;

  if (scheduled) {
    world = null;
    filters = null;
  } else {
    if (Object.hasOwn(data, "world")) world = data.world ?? null;

    filters = updatedFilters(data, existing);
  }

  return {
    triggerType,
    world,
    name: Object.hasOwn(data, "name")
      ? requestedRuleName(data.name, existing.name)
      : existing.name,
    filters,
    contentTemplate: Object.hasOwn(data, "contentTemplate")
      ? normalizeContentTemplate(data.contentTemplate)
      : existing.contentTemplate,
    ...scheduleConfig(triggerType, data, existing),
    ...scheduledMessageFields(ownerType, scheduled ? data : null, existing),
    enabled: data.enabled ?? existing.enabled,
    dedupeWindowSeconds: existing.dedupeWindowSeconds,
  };
};
