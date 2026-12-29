import {
  CheckCheck,
  Ban,
  CircleAlert,
  ShieldOff,
  Clock3,
  Send,
} from "lucide-react";
import { uniqBy } from "es-toolkit";
import type { BadgeProps } from "@lootlog/ui/components/badge";
import {
  CreateNotificationRuleDtoScheduleAnchor as NotificationScheduleAnchor,
  CreateNotificationRuleDtoTriggerType as NotificationTriggerType,
  type CreateNotificationRuleDtoTriggerType,
  type GuildNotificationRulesResponseDto,
  type NotificationTargetResponseDto,
} from "@lootlog/client/main";
import { toTemplateNpcSelection } from "./notification-rule-form-npc.utils";

type GuildNotificationTarget = NotificationTargetResponseDto;

type GuildNotificationRule = GuildNotificationRulesResponseDto["items"][number];

export const getJobStatusBadgeProps = (
  status: string,
): Pick<BadgeProps, "variant" | "icon"> => {
  switch (status) {
    case "SENT":
      return { variant: "ready", icon: CheckCheck };
    case "FAILED":
      return { variant: "alert", icon: CircleAlert };
    case "CANCELED":
      return { variant: "secondary", icon: Ban };
    case "BLOCKED":
      return { variant: "timer", icon: ShieldOff };
    case "PROCESSING":
      return { variant: "live", icon: Send };
    default:
      return { variant: "outline", icon: Clock3 };
  }
};

export const SUPPORTED_GUILD_NOTIFICATION_TRIGGER_TYPES = [
  NotificationTriggerType.TIMER_BEFORE_SPAWN,
  NotificationTriggerType.HERO_SIGHTED,
  NotificationTriggerType.LOOT_DRAW_RESOLVED,
  NotificationTriggerType.BINGO_MILESTONE,
  NotificationTriggerType.GUILD_LOOT_DROPPED,
  NotificationTriggerType.PARTY_GATHERING_CREATED,
  NotificationTriggerType.PERIODIC_DIGEST,
  NotificationTriggerType.SCHEDULED_MESSAGE,
] as const;

export const getNotificationTriggerTranslationKey = (
  triggerType: CreateNotificationRuleDtoTriggerType,
) => {
  switch (triggerType) {
    case NotificationTriggerType.TIMER_BEFORE_SPAWN:
      return "settings.notifications.triggers.timerBeforeSpawn";
    case NotificationTriggerType.NPC_SPAWNED:
      return "settings.notifications.triggers.npcSpawned";
    case NotificationTriggerType.WATCHED_ITEM_DROPPED:
      return "settings.notifications.triggers.watchedItemDropped";
    case NotificationTriggerType.SCHEDULED_MESSAGE:
      return "settings.notifications.triggers.scheduledMessage";
    case NotificationTriggerType.HERO_SIGHTED:
      return "settings.notifications.triggers.heroSighted";
    case NotificationTriggerType.LOOT_DRAW_RESOLVED:
      return "settings.notifications.triggers.lootDrawResolved";
    case NotificationTriggerType.BINGO_MILESTONE:
      return "settings.notifications.triggers.bingoMilestone";
    case NotificationTriggerType.GUILD_LOOT_DROPPED:
      return "settings.notifications.triggers.guildLootDropped";
    case NotificationTriggerType.PARTY_GATHERING_CREATED:
      return "settings.notifications.triggers.partyGatheringCreated";
    case NotificationTriggerType.PERIODIC_DIGEST:
      return "settings.notifications.triggers.periodicDigest";
  }
};

export const isSupportedGuildNotificationTrigger = (
  triggerType: CreateNotificationRuleDtoTriggerType,
) =>
  SUPPORTED_GUILD_NOTIFICATION_TRIGGER_TYPES.some(
    (supported) => supported === triggerType,
  );

export function notificationChannelState(
  target: Pick<GuildNotificationTarget, "active" | "canSend">,
) {
  if (!target.active) return "inactive";

  return target.canSend ? "ready" : "cannotSend";
}

export const getGuildNotificationTargetLabel = (
  target: Pick<GuildNotificationTarget, "displayName" | "externalId">,
) => target.displayName ?? target.externalId;

export const getGuildNotificationRuleTargetIds = (
  rule: Pick<GuildNotificationRule, "targets">,
) => rule.targets.map(({ target }) => String(target.id));

export const getGuildNotificationRuleNpcIds = (
  rule: Pick<GuildNotificationRule, "filters">,
) => {
  const npcIds = new Set<string>();
  const filters = rule.filters;

  if (!filters) {
    return [];
  }

  if (filters.npcId !== undefined && filters.npcId !== null) {
    npcIds.add(String(filters.npcId));
  }

  if (Array.isArray(filters.npcIds)) {
    for (const npcId of filters.npcIds) {
      if (npcId !== undefined && npcId !== null) {
        npcIds.add(String(npcId));
      }
    }
  }

  for (const templateId of filters.npcTemplateIds ?? []) {
    npcIds.add(toTemplateNpcSelection(templateId));
  }

  return Array.from(npcIds);
};

export const getGuildNotificationRuleNpcCount = (
  rule: Pick<GuildNotificationRule, "filters">,
) => getGuildNotificationRuleNpcIds(rule).length;

export const getGuildNotificationOrphanedRuleCount = (
  targetId: number,
  rules: GuildNotificationRule[],
) =>
  rules.filter(
    (rule) =>
      rule.targets.length === 1 && rule.targets[0]?.target.id === targetId,
  ).length;

export const mergeGuildNotificationTargets = (
  baseTargets: GuildNotificationTarget[],
  extraTargets: GuildNotificationTarget[],
) => {
  return uniqBy([...extraTargets, ...baseTargets], (target) => target.id).sort(
    (leftTarget, rightTarget) =>
      getGuildNotificationTargetLabel(leftTarget).localeCompare(
        getGuildNotificationTargetLabel(rightTarget),
        "pl",
      ),
  );
};

export const getGuildNotificationRuleScheduleTranslationKey = (
  rule: Pick<GuildNotificationRule, "scheduleAnchor" | "scheduleOffsetMinutes">,
) => {
  if (
    rule.scheduleAnchor === NotificationScheduleAnchor.MAX_SPAWN &&
    rule.scheduleOffsetMinutes === 0
  ) {
    return "settings.notifications.schedule.maxSpawnExact";
  }

  if (rule.scheduleAnchor === NotificationScheduleAnchor.MAX_SPAWN) {
    return "settings.notifications.schedule.maxSpawnBefore";
  }

  if (rule.scheduleOffsetMinutes === 0) {
    return "settings.notifications.schedule.minSpawnExact";
  }

  return "settings.notifications.schedule.minSpawnBefore";
};

export const getJobStatusLabel = (status: string, t: (key: string) => string) =>
  t(`settings.notifications.jobStatuses.${status.toLowerCase()}`);

export const getJobKindLabel = (kind: string, t: (key: string) => string) =>
  t(`settings.notifications.jobKinds.${kind.toLowerCase()}`);

const JOB_ERROR_TRANSLATION_KEYS = new Map([
  [
    "Loot source is no longer visible",
    "settings.notifications.jobErrors.lootSourceNotVisible",
  ],
  [
    "Missed delivery window",
    "settings.notifications.jobErrors.missedDeliveryWindow",
  ],
]);

export const getJobErrorMessage = (
  message: string,
  t: (key: string) => string,
) => {
  const key = JOB_ERROR_TRANSLATION_KEYS.get(message);

  return key ? t(key) : message;
};
