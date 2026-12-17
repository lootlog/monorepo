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
): Pick<BadgeProps, "variant" | "className"> => {
  switch (status) {
    case "SENT":
      return { variant: "ready" };
    case "FAILED":
    case "CANCELED":
      return { variant: "alert" };
    case "BLOCKED":
      return { variant: "timer" };
    default:
      return { variant: "outline" };
  }
};

const SUPPORTED_GUILD_NOTIFICATION_TRIGGER_TYPES = [
  NotificationTriggerType.TIMER_BEFORE_SPAWN,
  NotificationTriggerType.SCHEDULED_MESSAGE,
  NotificationTriggerType.HERO_SIGHTED,
  NotificationTriggerType.LOOT_DRAW_RESOLVED,
  NotificationTriggerType.BINGO_MILESTONE,
  NotificationTriggerType.GUILD_LOOT_DROPPED,
  NotificationTriggerType.PARTY_GATHERING_CREATED,
  NotificationTriggerType.PERIODIC_DIGEST,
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

export const TIMER_PRESET_SIMPLE =
  "**{{npcName}}** respi od {{minSpawnTime}} do {{maxSpawnTime}}";

export const TIMER_PRESET_DETAILED =
  "**{{ruleName}}**\n🐉 **{{npcName}}** (ID: {{npcId}})\n🌍 {{world}}\n⏰ {{minSpawnTime}} – {{maxSpawnTime}}";

export const TIMER_PRESET_MINIMAL = "{{npcName}} - {{minSpawnTime}}";

export const SCHEDULED_PRESET_SIMPLE = "## {{ruleName}}\n\n{{scheduledFor}}";

export const SCHEDULED_PRESET_MINIMAL = "{{ruleName}}";

export const HERO_SIGHTING_PRESET_SIMPLE =
  "**{{heroName}}** ({{heroLevel}}) — {{state}}: **{{mapName}}**";

export const HERO_SIGHTING_PRESET_DETAILED =
  "## {{heroName}} ({{heroLevel}})\n\n{{state}}: **{{mapName}}**\n🌍 {{world}}\n🔎 Wykrył: {{detectedBy}}";

export const HERO_SIGHTING_PRESET_MINIMAL = "{{heroName}} - {{mapName}}";

export const getDefaultHeroSightingContentTemplate = () =>
  HERO_SIGHTING_PRESET_SIMPLE;

export const LOOT_DRAW_PRESET_SIMPLE =
  "## Koło: {{itemName}}\n\n{{outcome}}\nZakręcił: **{{drawnBy}}** · Świat: **{{world}}**";

export const LOOT_DRAW_PRESET_DETAILED =
  "## 🎡 {{itemName}}\n\n{{outcome}}\n🐉 {{npcName}}\n🌍 {{world}}\n🎲 Zakręcił: {{drawnBy}}";

export const LOOT_DRAW_PRESET_MINIMAL = "{{itemName}}: {{outcome}}";

export const getDefaultLootDrawContentTemplate = () => LOOT_DRAW_PRESET_SIMPLE;

const BINGO_MILESTONE_PRESET_SIMPLE =
  "## {{boardName}} — {{milestoneLabel}}\n\n**{{memberName}}** zalicza pole **{{tileTitle}}**\n{{summary}}\nPostęp: **{{completedTileCount}}/{{totalTileCount}}** pól · **{{completedLinesCount}}** linii · **{{totalPoints}}** pkt";

export const getDefaultBingoMilestoneContentTemplate = () =>
  BINGO_MILESTONE_PRESET_SIMPLE;

export const getDefaultGuildNotificationRuleContentTemplate = () =>
  TIMER_PRESET_SIMPLE;

export const getDefaultScheduledMessageContentTemplate = () =>
  SCHEDULED_PRESET_SIMPLE;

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
