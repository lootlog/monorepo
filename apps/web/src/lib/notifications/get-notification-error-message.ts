import type { TOptions } from "i18next";
import {
  getApiErrorNumberDetail,
  getApiErrorStringField,
} from "@lootlog/client/transport";

type TranslateFunction = (key: string, options?: TOptions) => string;

const DM_REQUIRED = "settings.userNotifications.validation.dmRequired";

const REJECTION_KEYS = new Map([
  ["ACTIVE_DISCORD_DM_TARGET_REQUIRED", DM_REQUIRED],
  ["USER_DISCORD_DM_TARGET_MUST_BE_ACTIVE_AND_CAN_SEND", DM_REQUIRED],
  [
    "SELECTED_GUILDS_NOT_AVAILABLE_FOR_AUTHENTICATED_USER",
    "settings.userNotifications.validation.guildSelectionUnavailable",
  ],
  [
    "USER_DM_TEST_TRIGGER_LIMIT_REACHED",
    "settings.userNotifications.validation.dmTestLimitReached",
  ],
  [
    "USER_WATCHED_ITEM_LIMIT_REACHED",
    "settings.userNotifications.validation.watchLimitReached",
  ],
  [
    "GUILD_NOTIFICATION_RULE_LIMIT_REACHED",
    "settings.notifications.errors.ruleLimitReached",
  ],
  [
    "NOTIFICATION_RULE_MAX_NPCS_EXCEEDED",
    "settings.notifications.errors.ruleNpcLimitExceeded",
  ],
  [
    "NOTIFICATION_RULE_NAME_RESERVED",
    "settings.notifications.errors.ruleNameReserved",
  ],
  ["NOTIFICATION_RULE_NOT_FOUND", "settings.notifications.errors.ruleNotFound"],
  [
    "NOTIFICATION_RULE_REQUIRES_ACTIVE_SENDABLE_TARGET",
    "settings.notifications.errors.ruleWithoutSendableTarget",
  ],
  [
    "ONLY_ENABLED_RULES_CAN_BE_TEST_TRIGGERED",
    "settings.notifications.errors.ruleDisabled",
  ],
  [
    "TEST_TRIGGER_LIMIT_REACHED_FOR_RULE",
    "settings.notifications.errors.ruleTestLimitReached",
  ],
  [
    "INVALID_NOTIFICATION_TARGETS",
    "settings.notifications.errors.targetsUnavailable",
  ],
  [
    "NOTIFICATION_TARGET_NOT_FOUND",
    "settings.notifications.errors.targetNotFound",
  ],
  [
    "SELECTED_DISCORD_CHANNEL_NOT_AVAILABLE",
    "settings.notifications.errors.channelUnavailable",
  ],
  ["NOTIFICATION_JOB_NOT_FOUND", "settings.notifications.errors.jobNotFound"],
  [
    "ONLY_PENDING_NOTIFICATION_JOBS_CAN_BE_CANCELED",
    "settings.notifications.errors.jobNotPending",
  ],
]);

const LIMIT_DETAILS = new Map([
  ["USER_WATCHED_ITEM_LIMIT_REACHED", "watchedItemLimit"],
  ["GUILD_NOTIFICATION_RULE_LIMIT_REACHED", "ruleLimit"],
  ["NOTIFICATION_RULE_MAX_NPCS_EXCEEDED", "maxNpcsPerRule"],
]);

export const getNotificationErrorMessage = (
  cause: unknown,
  t: TranslateFunction,
  fallback: string,
) => {
  const code = getApiErrorStringField(cause, "code") ?? "";
  const key = REJECTION_KEYS.get(code);

  if (key === undefined) return fallback;

  const limitDetail = LIMIT_DETAILS.get(code);

  return limitDetail === undefined
    ? t(key)
    : t(key, { limit: getApiErrorNumberDetail(cause, limitDetail) });
};
