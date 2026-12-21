import { discordGuildChannelFields } from "@lootlog/schema/discord";
import { DiscordGuildSyncStateResponse } from "#src/contracts/guilds/schemas";
import * as Schema from "effect/Schema";
import {
  NotificationOwnerTypeSchema,
  NotificationProviderSchema,
  NotificationTargetTypeSchema,
  NotificationTriggerTypeSchema,
  NotificationJobStatusSchema,
} from "@lootlog/schema/notifications";
import { Error as NotificationError } from "#src/notifications/error";
import {
  DateTimeWithOffsetString,
  DateTimeString,
  FiniteNumber,
  SafeInteger,
  JsonValue,
  LevelFilter,
  NonEmptyString,
  PositiveSafeInteger,
} from "@lootlog/schema/http-scalars";

const notificationTargetFields = {
  id: SafeInteger,
  ownerType: NotificationOwnerTypeSchema,
  ownerId: Schema.String,
  provider: NotificationProviderSchema,
  targetType: NotificationTargetTypeSchema,
  externalId: Schema.String,
  displayName: Schema.NullOr(Schema.String),
  guildName: Schema.NullOr(Schema.String),
  metadata: JsonValue,
  active: Schema.Boolean,
  canSend: Schema.Boolean,
  lastSyncedAt: Schema.NullOr(DateTimeString),
  lastDeliveryAt: Schema.NullOr(DateTimeString),
  lastDeliveryError: Schema.NullOr(Schema.String),
  createdAt: DateTimeString,
  updatedAt: DateTimeString,
};

export const NotificationTargetResponse = Schema.Struct(
  notificationTargetFields,
).annotate({ identifier: "NotificationTargetResponseDto" });

export type NotificationTargetResponse = typeof NotificationTargetResponse.Type;

export const CreateNotificationTargetRequest = Schema.Struct({
  targetType: NotificationTargetTypeSchema,
  externalId: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(100))),
  displayName: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(255))),
}).annotate({ identifier: "CreateNotificationTargetDto" });

export type CreateNotificationTargetRequest =
  typeof CreateNotificationTargetRequest.Type;

export const AvailableOrganizationNotificationTargetsResponse = Schema.Struct({
  channels: Schema.Array(
    Schema.Struct({
      id: SafeInteger,
      ...discordGuildChannelFields,
      parentId: Schema.NullOr(Schema.String),
      position: SafeInteger,
      lastSyncedAt: DateTimeString,
      createdAt: DateTimeString,
      updatedAt: DateTimeString,
    }),
  ),
  syncState: Schema.NullOr(DiscordGuildSyncStateResponse),
}).annotate({ identifier: "GuildAvailableNotificationTargetsResponseDto" });

export type AvailableOrganizationNotificationTargetsResponse =
  typeof AvailableOrganizationNotificationTargetsResponse.Type;

export const UpdateNotificationTargetRequest = Schema.Struct({
  displayName: Schema.optionalKey(
    Schema.NullOr(Schema.String.check(Schema.isMaxLength(255))),
  ),
  active: Schema.optionalKey(Schema.Boolean),
}).annotate({ identifier: "UpdateNotificationTargetDto" });

export type UpdateNotificationTargetRequest =
  typeof UpdateNotificationTargetRequest.Type;

const NotificationTestQuota = Schema.Struct({
  limit: SafeInteger,
  used: SafeInteger,
  remaining: SafeInteger,
  windowSeconds: SafeInteger,
  nextAvailableAt: Schema.NullOr(DateTimeWithOffsetString),
});

const notificationRuleFields = {
  id: SafeInteger,
  ownerType: NotificationOwnerTypeSchema,
  ownerId: Schema.String,
  triggerType: NotificationTriggerTypeSchema,
  guildId: Schema.NullOr(Schema.String),
  world: Schema.NullOr(Schema.String),
  name: Schema.NullOr(Schema.String),
  filters: Schema.NullOr(
    Schema.Struct({
      guildIds: Schema.optionalKey(Schema.Array(Schema.String)),
      world: Schema.optionalKey(Schema.String),
      npcId: Schema.optionalKey(Schema.NullOr(SafeInteger)),
      npcIds: Schema.optionalKey(Schema.Array(SafeInteger)),
      npcTemplateIds: Schema.optionalKey(Schema.Array(SafeInteger)),
      itemId: Schema.optionalKey(Schema.NullOr(SafeInteger)),
      itemIds: Schema.optionalKey(Schema.Array(SafeInteger)),
      npcLevelMin: Schema.optionalKey(SafeInteger),
      npcLevelMax: Schema.optionalKey(SafeInteger),
      rarities: Schema.optionalKey(Schema.Array(Schema.String)),
      npcTypes: Schema.optionalKey(Schema.Array(Schema.String)),
      createThread: Schema.optionalKey(Schema.Boolean),
    }),
  ),
  contentTemplate: Schema.NullOr(Schema.String),
  scheduleStrategy: Schema.NullOr(
    Schema.Literals(["SPAWN_WINDOW_RELATIVE", "FIXED_DATETIME"]),
  ),
  scheduleAnchor: Schema.NullOr(Schema.Literals(["MIN_SPAWN", "MAX_SPAWN"])),
  scheduleOffsetMinutes: Schema.NullOr(SafeInteger),
  scheduledAt: Schema.NullOr(DateTimeString),
  scheduleIntervalType: Schema.NullOr(
    Schema.Literals(["ONCE", "HOURLY", "DAILY", "WEEKLY"]),
  ),
  scheduleIntervalValue: Schema.NullOr(SafeInteger),
  scheduleWeekday: Schema.NullOr(SafeInteger),
  scheduleTimeOfDay: Schema.NullOr(Schema.String),
  scheduledUntil: Schema.NullOr(DateTimeString),
  scheduleTimezone: Schema.NullOr(Schema.String),
  enabled: Schema.Boolean,
  dedupeWindowSeconds: SafeInteger,
  createdAt: DateTimeString,
  updatedAt: DateTimeString,
};

const notificationRuleResponseFields = {
  ...notificationRuleFields,
  targets: Schema.Array(
    Schema.Struct({
      ruleId: SafeInteger,
      targetId: SafeInteger,
      createdAt: DateTimeString,
      target: Schema.Struct(notificationTargetFields),
    }),
  ),
};

export const OrganizationNotificationRulesResponse = Schema.Struct({
  items: Schema.Array(
    Schema.Struct({
      ...notificationRuleResponseFields,
      testTrigger: NotificationTestQuota,
    }),
  ),
  limits: Schema.Struct({
    ruleLimit: SafeInteger,
    ruleCount: SafeInteger,
    maxNpcsPerRule: SafeInteger,
    testTriggerLimit: SafeInteger,
    testTriggerWindowSeconds: SafeInteger,
  }),
}).annotate({ identifier: "GuildNotificationRulesResponseDto" });

export type OrganizationNotificationRulesResponse =
  typeof OrganizationNotificationRulesResponse.Type;

const notificationRuleInputFields = {
  name: Schema.optionalKey(
    Schema.NullOr(Schema.String.check(Schema.isMaxLength(255))),
  ),
  contentTemplate: Schema.optionalKey(
    Schema.NullOr(Schema.String.check(Schema.isMaxLength(4000))),
  ),
  world: Schema.optionalKey(Schema.String.check(Schema.isMaxLength(50))),
  npcId: Schema.optionalKey(SafeInteger),
  npcIds: Schema.optionalKey(
    Schema.Array(SafeInteger).check(Schema.isMaxLength(5)),
  ),
  npcTemplateIds: Schema.optionalKey(
    Schema.Array(PositiveSafeInteger).check(Schema.isMaxLength(5)).annotate({
      description:
        "Margonem template ids (`tpl`). Matches every timer observed with one of these templates; `npcId` and `npcIds` match a timer's own NPC id.",
    }),
  ),
  npcLevelMin: Schema.optionalKey(Schema.NullOr(LevelFilter)),
  npcLevelMax: Schema.optionalKey(Schema.NullOr(LevelFilter)),
  itemId: Schema.optionalKey(SafeInteger),
  itemIds: Schema.optionalKey(
    Schema.Array(SafeInteger).check(Schema.isMaxLength(20)),
  ),
  scheduleStrategy: Schema.optionalKey(
    Schema.Literals(["SPAWN_WINDOW_RELATIVE", "FIXED_DATETIME"]),
  ),
  scheduleAnchor: Schema.optionalKey(
    Schema.Literals(["MIN_SPAWN", "MAX_SPAWN"]),
  ),
  scheduleOffsetMinutes: Schema.optionalKey(
    Schema.Number.check(Schema.isInt())
      .check(Schema.isGreaterThanOrEqualTo(0))
      .check(Schema.isLessThanOrEqualTo(1440)),
  ),
  scheduledAt: Schema.optionalKey(DateTimeWithOffsetString),
  scheduleIntervalType: Schema.optionalKey(
    Schema.Literals(["ONCE", "HOURLY", "DAILY", "WEEKLY"]),
  ),
  scheduleIntervalValue: Schema.optionalKey(
    Schema.Number.check(Schema.isInt())
      .check(Schema.isGreaterThanOrEqualTo(1))
      .check(Schema.isLessThanOrEqualTo(24)),
  ),
  scheduleWeekday: Schema.optionalKey(
    Schema.Number.check(Schema.isInt())
      .check(Schema.isGreaterThanOrEqualTo(0))
      .check(Schema.isLessThanOrEqualTo(6)),
  ),
  scheduleTimeOfDay: Schema.optionalKey(
    Schema.String.check(Schema.isPattern(new RegExp("^\\d{2}:\\d{2}$", "u"))),
  ),
  scheduledUntil: Schema.optionalKey(Schema.NullOr(DateTimeWithOffsetString)),
  scheduleTimezone: Schema.optionalKey(
    Schema.String.check(Schema.isMaxLength(50)),
  ),
  rarities: Schema.optionalKey(Schema.Array(Schema.String)),
  npcTypes: Schema.optionalKey(Schema.Array(Schema.String)),
  createThread: Schema.optionalKey(Schema.Boolean),
  enabled: Schema.optionalKey(Schema.Boolean),
};

const targetsAtLeastOneNpc = (data: {
  readonly npcId?: number | null;
  readonly npcIds?: ReadonlyArray<number>;
  readonly npcTemplateIds?: ReadonlyArray<number>;
}) => {
  if (
    data.npcId === undefined &&
    data.npcIds === undefined &&
    data.npcTemplateIds === undefined
  )
    return undefined;

  return (data.npcId !== undefined && data.npcId !== null) ||
    (data.npcIds?.length ?? 0) > 0 ||
    (data.npcTemplateIds?.length ?? 0) > 0
    ? undefined
    : {
        path: ["npcId"],
        issue: NotificationError.NOTIFICATION_RULE_MUST_TARGET_AT_LEAST_ONE_NPC,
      };
};

const levelRangeInOrder = (data: {
  readonly npcLevelMin?: number | null;
  readonly npcLevelMax?: number | null;
}) =>
  (data.npcLevelMin ?? 0) <= (data.npcLevelMax ?? Number.POSITIVE_INFINITY)
    ? undefined
    : { path: ["npcLevelMin"], issue: "npcLevelMin must be <= npcLevelMax" };

export const CreateNotificationRuleRequest = Schema.Struct({
  ...notificationRuleInputFields,
  triggerType: NotificationTriggerTypeSchema,
  targetIds: Schema.Array(SafeInteger).check(Schema.isMaxLength(3)),
})
  .check(
    Schema.makeFilter((data) =>
      data.triggerType === "SCHEDULED_MESSAGE" ||
      data.triggerType === "PERIODIC_DIGEST" ||
      (data.world !== undefined && data.world.length > 0)
        ? undefined
        : {
            path: ["world"],
            issue: NotificationError.NOTIFICATION_RULE_WORLD_REQUIRED,
          },
    ),
  )
  .check(Schema.makeFilter(targetsAtLeastOneNpc))
  .check(Schema.makeFilter(levelRangeInOrder))
  .annotate({ identifier: "CreateNotificationRuleDto" });

export type CreateNotificationRuleRequest =
  typeof CreateNotificationRuleRequest.Type;

export const NotificationRuleResponse = Schema.Struct(
  notificationRuleResponseFields,
).annotate({ identifier: "NotificationRuleResponseDto" });

export type NotificationRuleResponse = typeof NotificationRuleResponse.Type;

export const UpdateNotificationRuleRequest = Schema.Struct({
  ...notificationRuleInputFields,
  triggerType: Schema.optionalKey(NotificationTriggerTypeSchema),
  targetIds: Schema.optionalKey(
    Schema.Array(SafeInteger).check(Schema.isMaxLength(3)),
  ),
})
  .check(
    Schema.makeFilter((data) =>
      data.world === undefined || data.world.trim().length > 0
        ? undefined
        : {
            path: ["world"],
            issue: NotificationError.NOTIFICATION_RULE_WORLD_REQUIRED,
          },
    ),
  )
  .check(Schema.makeFilter(targetsAtLeastOneNpc))
  .check(Schema.makeFilter(levelRangeInOrder))
  .annotate({ identifier: "UpdateNotificationRuleDto" });

export type UpdateNotificationRuleRequest =
  typeof UpdateNotificationRuleRequest.Type;

const NotificationJob = Schema.Struct({
  id: Schema.String,
  ruleId: SafeInteger,
  targetId: SafeInteger,
  ownerType: NotificationOwnerTypeSchema,
  ownerId: Schema.String,
  jobKind: Schema.Literals(["SCHEDULED", "INSTANT", "TEST"]),
  scheduledFor: DateTimeString,
  status: NotificationJobStatusSchema,
  idempotencyKey: Schema.String,
  sourceEntityType: Schema.NullOr(Schema.String),
  sourceEntityId: Schema.NullOr(Schema.String),
  sourceEventId: Schema.NullOr(Schema.String),
  payloadSnapshot: Schema.NullOr(
    Schema.Struct({
      title: Schema.optionalKey(Schema.NullOr(Schema.String)),
      message: Schema.optionalKey(Schema.NullOr(Schema.String)),
      content: Schema.optionalKey(Schema.NullOr(Schema.String)),
      allowedMentions: Schema.optionalKey(
        Schema.Struct({
          parse: Schema.optionalKey(
            Schema.Array(Schema.Literals(["roles", "users", "everyone"])),
          ),
          roles: Schema.optionalKey(Schema.Array(Schema.String)),
          users: Schema.optionalKey(Schema.Array(Schema.String)),
          repliedUser: Schema.optionalKey(Schema.Boolean),
        }),
      ),
      ruleId: Schema.optionalKey(Schema.NullOr(SafeInteger)),
      ruleName: Schema.optionalKey(Schema.NullOr(Schema.String)),
      triggerType: Schema.optionalKey(
        Schema.NullOr(NotificationTriggerTypeSchema),
      ),
      world: Schema.optionalKey(Schema.NullOr(Schema.String)),
      npcId: Schema.optionalKey(Schema.NullOr(SafeInteger)),
      npcName: Schema.optionalKey(Schema.NullOr(Schema.String)),
      timerKey: Schema.optionalKey(Schema.NullOr(Schema.String)),
      minSpawnTime: Schema.optionalKey(Schema.NullOr(DateTimeWithOffsetString)),
      maxSpawnTime: Schema.optionalKey(Schema.NullOr(DateTimeWithOffsetString)),
      scheduledFor: Schema.optionalKey(Schema.NullOr(DateTimeWithOffsetString)),
      scheduleStrategy: Schema.optionalKey(
        Schema.NullOr(
          Schema.Literals(["SPAWN_WINDOW_RELATIVE", "FIXED_DATETIME"]),
        ),
      ),
      scheduleAnchor: Schema.optionalKey(
        Schema.NullOr(Schema.Literals(["MIN_SPAWN", "MAX_SPAWN"])),
      ),
      scheduleOffsetMinutes: Schema.optionalKey(Schema.NullOr(SafeInteger)),
      contentTemplate: Schema.optionalKey(Schema.NullOr(Schema.String)),
      testTriggeredAt: Schema.optionalKey(
        Schema.NullOr(DateTimeWithOffsetString),
      ),
    }),
  ),
  attemptCount: SafeInteger,
  lastError: Schema.NullOr(Schema.String),
  blockedReason: Schema.NullOr(Schema.String),
  providerMessageId: Schema.NullOr(Schema.String),
  processedAt: Schema.NullOr(DateTimeString),
  createdAt: DateTimeString,
  updatedAt: DateTimeString,
  rule: Schema.Struct(notificationRuleFields),
  target: Schema.Struct(notificationTargetFields),
});

export const NotificationJobsResponse = Schema.Struct({
  pending: Schema.Array(NotificationJob),
  history: Schema.Array(NotificationJob),
}).annotate({ identifier: "NotificationJobsResponseDto" });

export type NotificationJobsResponse = typeof NotificationJobsResponse.Type;

const NotificationTargetTestResponse = Schema.Struct({
  ...notificationTargetFields,
  testTrigger: NotificationTestQuota,
}).annotate({ identifier: "NotificationTargetWithTestTriggerResponseDto" });

type NotificationTargetTestResponse =
  typeof NotificationTargetTestResponse.Type;

export const WatchedItemResponse = Schema.Struct({
  id: SafeInteger,
  userId: Schema.String,
  itemId: SafeInteger,
  itemName: Schema.String,
  world: Schema.String,
  enabled: Schema.Boolean,
  notificationRuleId: Schema.NullOr(SafeInteger),
  createdAt: DateTimeString,
  updatedAt: DateTimeString,
  itemSnapshot: Schema.NullOr(
    Schema.Struct({
      name: Schema.String,
      icon: Schema.String,
      rarity: Schema.NullOr(Schema.String),
      lvl: Schema.NullOr(SafeInteger),
      type: Schema.NullOr(Schema.String),
      stat: Schema.String,
    }),
  ),
  notificationRule: Schema.NullOr(
    Schema.Struct(notificationRuleResponseFields),
  ),
}).annotate({ identifier: "WatchedItemResponseDto" });

export type WatchedItemResponse = typeof WatchedItemResponse.Type;

const watchedItemInputFields = {
  itemId: SafeInteger,
  itemName: NonEmptyString.check(Schema.isMaxLength(255)),
  world: NonEmptyString.check(Schema.isMaxLength(50)),
};

export const CreateWatchedItemRequest = Schema.Struct({
  ...watchedItemInputFields,
  guildIds: Schema.Array(Schema.String.check(Schema.isMaxLength(50)))
    .check(Schema.isMinLength(1))
    .check(Schema.isMaxLength(20)),
}).annotate({ identifier: "CreateWatchedItemDto" });

export type CreateWatchedItemRequest = typeof CreateWatchedItemRequest.Type;

export const QuickAddWatchedItemRequest = Schema.Struct({
  ...watchedItemInputFields,
  guildId: NonEmptyString.check(Schema.isMaxLength(50)),
}).annotate({ identifier: "CreateWatchedItemQuickAddDto" });

export type QuickAddWatchedItemRequest = typeof QuickAddWatchedItemRequest.Type;

export const OrganizationNotificationParams = Schema.Struct({
  guildId: Schema.String,
});

export type OrganizationNotificationParams =
  typeof OrganizationNotificationParams.Type;

export const OrganizationNotificationTargetsResponse = Schema.Array(
  NotificationTargetResponse,
);

export type OrganizationNotificationTargetsResponse =
  typeof OrganizationNotificationTargetsResponse.Type;

export const OrganizationNotificationTargetParams = Schema.Struct({
  targetId: FiniteNumber,
  guildId: Schema.String,
});

export type OrganizationNotificationTargetParams =
  typeof OrganizationNotificationTargetParams.Type;

export const OrganizationNotificationRuleParams = Schema.Struct({
  ruleId: FiniteNumber,
  guildId: Schema.String,
});

export type OrganizationNotificationRuleParams =
  typeof OrganizationNotificationRuleParams.Type;

export const OrganizationNotificationJobParams = Schema.Struct({
  jobId: Schema.String.annotate({ examples: ["job_123"] }),
  guildId: Schema.String,
});

export type OrganizationNotificationJobParams =
  typeof OrganizationNotificationJobParams.Type;

export const UserNotificationTargetsResponse = Schema.Array(
  NotificationTargetTestResponse,
);

export type UserNotificationTargetsResponse =
  typeof UserNotificationTargetsResponse.Type;

export const NotificationTargetParams = Schema.Struct({
  targetId: FiniteNumber,
});

export type NotificationTargetParams = typeof NotificationTargetParams.Type;

export const NotificationRulesResponse = Schema.Array(NotificationRuleResponse);

export type NotificationRulesResponse = typeof NotificationRulesResponse.Type;

export const NotificationRuleParams = Schema.Struct({
  ruleId: FiniteNumber,
});

export type NotificationRuleParams = typeof NotificationRuleParams.Type;

export const WatchedItemsResponse = Schema.Array(WatchedItemResponse);

export type WatchedItemsResponse = typeof WatchedItemsResponse.Type;

export const WatchedItemParams = Schema.Struct({
  watchedItemId: FiniteNumber,
});

export type WatchedItemParams = typeof WatchedItemParams.Type;
