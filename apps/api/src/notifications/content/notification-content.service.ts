import {
  BINGO_DEFAULT_BOARD_SIZE,
  type BingoMilestoneNotificationEvent,
} from "@lootlog/schema/bingo";
import {
  isJsonObject,
  type JsonObject,
  type JsonValue,
} from "#src/database/json";
import {
  BINGO_MILESTONE_TITLE,
  bingoMilestoneLabel,
  bingoMilestoneMessage,
  DEFAULT_BINGO_MILESTONE_TEMPLATE,
  DEFAULT_HERO_SIGHTING_TEMPLATE,
  HERO_SIGHTED_TITLE,
  HERO_SIGHTING_STATE_LABEL,
  heroSightingMessage,
  DEFAULT_TIMER_NOTIFICATION_TEMPLATE,
  DEFAULT_SCHEDULED_MESSAGE_TEMPLATE,
  TIMER_NOTIFICATION_TITLE,
  SCHEDULED_MESSAGE_TITLE,
  SCHEDULED_MESSAGE_DEFAULT_NAME,
  GENERIC_NOTIFICATION_TITLE,
  SPAWN_NOTIFICATION_FALLBACK_NAME,
  TIMER_BEFORE_SPAWN_LABEL,
  timerNotificationMessage,
  scheduledMessageNotification,
  ruleTestWithWorld,
  ruleTestWithoutWorld,
  DEFAULT_LOOT_DRAW_TEMPLATE,
  LOOT_DRAW_RESOLVED_TITLE,
  lootDrawMessage,
  lootDrawOutcomeLine,
} from "#src/notifications/content/notification-messages";
import { formatLootDrawTickets } from "@lootlog/domain/loot-draw";
import { Schema } from "effect";
import { formatDiscordRelativeTimestamp } from "#src/notifications/content/discord-timestamp";
import {
  NotificationScheduleAnchor,
  type DiscordNotificationAllowedMentions,
  type NotificationScheduleStrategy,
  LootDrawOutcome,
  LootDrawResolvedNotificationEventSchema,
  type LootDrawResolvedNotificationEvent,
  NotificationTargetType,
  NotificationTriggerType,
} from "@lootlog/schema/notifications";

type AllowedMention = "roles" | "users" | "everyone";

const parseAllowedMentionList = (
  value: JsonValue | undefined,
): AllowedMention[] | undefined =>
  Array.isArray(value)
    ? value.filter(
        (entry): entry is AllowedMention =>
          entry === "roles" || entry === "users" || entry === "everyone",
      )
    : undefined;

const parseStringList = (value: JsonValue | undefined): string[] | undefined =>
  Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : undefined;

interface MentionFields {
  allowedMentions?: DiscordNotificationAllowedMentions;
}

interface ContentRule {
  id: number;
  name: string | null;
  triggerType: NotificationTriggerType;
  contentTemplate?: string | null;
}

interface ContentInput {
  notificationRule: ContentRule;
  target: { targetType: NotificationTargetType };
}

const fillTemplate = (
  template: string,
  values: Readonly<Record<string, string>>,
) =>
  template.replaceAll(/\{\{(\w+)\}\}/g, (match, name: string) =>
    Object.hasOwn(values, name) ? (values[name] ?? match) : match,
  );

class NotificationContent {
  buildTimerNotificationPayload(
    params: ContentInput & {
      notificationRule: {
        scheduleStrategy: NotificationScheduleStrategy | null;
        scheduleAnchor: NotificationScheduleAnchor | null;
        scheduleOffsetMinutes: number | null;
      };
      npcId: number;
      npcName: string | null;
      world: string;
      timerKey: string;
      minSpawnTime: Date;
      maxSpawnTime: Date;
      scheduledFor: Date;
    },
  ) {
    const { notificationRule: rule, world, npcId } = params;
    const npcName = params.npcName ?? `NPC #${npcId}`;

    return {
      title: TIMER_NOTIFICATION_TITLE,
      message: timerNotificationMessage(
        npcName,
        world,
        rule.scheduleAnchor === NotificationScheduleAnchor.MAX_SPAWN,
        rule.scheduleOffsetMinutes ?? 0,
      ),
      ...this.renderContent(params, DEFAULT_TIMER_NOTIFICATION_TEMPLATE, {
        ruleName: rule.name?.trim() || SPAWN_NOTIFICATION_FALLBACK_NAME,
        npcName,
        npcId: String(npcId),
        world,
        minSpawnTime: formatDiscordRelativeTimestamp(params.minSpawnTime),
        maxSpawnTime: formatDiscordRelativeTimestamp(params.maxSpawnTime),
        scheduledFor: formatDiscordRelativeTimestamp(params.scheduledFor),
      }),
      world,
      npcId,
      npcName: params.npcName,
      timerKey: params.timerKey,
      minSpawnTime: params.minSpawnTime.toISOString(),
      maxSpawnTime: params.maxSpawnTime.toISOString(),
      scheduledFor: params.scheduledFor.toISOString(),
      scheduleStrategy: rule.scheduleStrategy,
      scheduleAnchor: rule.scheduleAnchor,
      scheduleOffsetMinutes: rule.scheduleOffsetMinutes,
    } satisfies JsonObject;
  }

  buildScheduledMessagePayload(
    params: ContentInput & {
      scheduledFor: Date;
    },
  ) {
    const ruleName =
      params.notificationRule.name?.trim() || SCHEDULED_MESSAGE_DEFAULT_NAME;

    return {
      title: SCHEDULED_MESSAGE_TITLE,
      message: scheduledMessageNotification(ruleName),
      ...this.renderContent(params, DEFAULT_SCHEDULED_MESSAGE_TEMPLATE, {
        ruleName,
        scheduledFor: formatDiscordRelativeTimestamp(params.scheduledFor),
      }),
      scheduledFor: params.scheduledFor.toISOString(),
    } satisfies JsonObject;
  }

  buildHeroSightingPayload(
    params: ContentInput & {
      sighting: {
        readonly id: number;
        readonly world: string;
        readonly hero: { readonly name: string; readonly lvl: number };
        readonly heroLevel: string;
        readonly mapName: string;
        readonly detectedBy: string;
      };
    },
  ) {
    const { sighting } = params;
    const state = HERO_SIGHTING_STATE_LABEL;

    const placeholderValues = {
      ruleName: params.notificationRule.name?.trim() || HERO_SIGHTED_TITLE,
      heroName: sighting.hero.name,
      heroLevel: sighting.heroLevel,
      mapName: sighting.mapName,
      state,
      detectedBy: sighting.detectedBy,
      world: sighting.world,
    } satisfies Record<string, string>;

    return {
      title: HERO_SIGHTED_TITLE,
      message: heroSightingMessage(
        sighting.hero.name,
        state,
        sighting.mapName,
        sighting.world,
      ),
      ...this.renderContent(
        params,
        DEFAULT_HERO_SIGHTING_TEMPLATE,
        placeholderValues,
      ),
      world: sighting.world,
      heroSightingId: sighting.id,
      heroName: sighting.hero.name,
      mapName: sighting.mapName,
    } satisfies JsonObject;
  }

  buildLootDrawPayload(
    params: ContentInput & {
      event: LootDrawResolvedNotificationEvent;
    },
  ) {
    const { event } = params;
    const { draw } = event;
    const winner = draw.entrants[draw.winnerIndex];
    const winnerName = winner?.name ?? "";

    const voided =
      event.outcome === LootDrawOutcome.VOIDED ? draw.voided : null;

    const placeholderValues = {
      ruleName:
        params.notificationRule.name?.trim() || LOOT_DRAW_RESOLVED_TITLE,
      itemName: event.item.name,
      winnerName,
      outcome: lootDrawOutcomeLine(
        winnerName,
        formatLootDrawTickets(winner?.tickets ?? 0),
        voided,
      ),
      drawnBy: draw.drawnBy,
      npcName: event.npcName ?? "",
      world: event.world,
      reason: voided?.reason ?? "",
    } satisfies Record<string, string>;

    return {
      title: LOOT_DRAW_RESOLVED_TITLE,
      message: lootDrawMessage(event.item.name, winnerName, voided !== null),
      ...this.renderContent(
        params,
        DEFAULT_LOOT_DRAW_TEMPLATE,
        placeholderValues,
      ),
      world: event.world,
      lootId: event.lootId,
      lootDraw: Schema.encodeSync(LootDrawResolvedNotificationEventSchema)(
        event,
      ),
    } satisfies JsonObject;
  }

  buildBingoMilestonePayload(
    params: ContentInput & {
      event: BingoMilestoneNotificationEvent;
    },
  ) {
    const { event } = params;

    const placeholderValues = {
      ruleName: params.notificationRule.name?.trim() || BINGO_MILESTONE_TITLE,
      boardName: event.boardName,
      memberName: event.memberName,
      tileTitle: event.tileTitle,
      milestoneLabel: bingoMilestoneLabel(event.milestoneKind),
      summary: event.summary,
      completedTileCount: String(event.completedTileCount),
      totalTileCount: String(
        event.totalTileCount ??
          BINGO_DEFAULT_BOARD_SIZE * BINGO_DEFAULT_BOARD_SIZE,
      ),
      completedLinesCount: String(event.completedLinesCount),
      totalPoints: String(event.totalPoints),
      world: event.world ?? "",
    } satisfies Record<string, string>;

    return {
      title: BINGO_MILESTONE_TITLE,
      message: bingoMilestoneMessage(
        event.memberName,
        event.tileTitle,
        event.boardName,
        event.milestoneKind,
      ),
      ...this.renderContent(
        params,
        DEFAULT_BINGO_MILESTONE_TEMPLATE,
        placeholderValues,
      ),
      world: event.world,
      boardId: event.boardId,
      tileId: event.tileId,
    } satisfies JsonObject;
  }

  buildGenericTestNotificationPayload({
    notificationRule: rule,
  }: {
    notificationRule: ContentRule & { world: string | null };
  }) {
    const ruleLabel =
      rule.name?.trim() ||
      (rule.triggerType === NotificationTriggerType.TIMER_BEFORE_SPAWN
        ? TIMER_BEFORE_SPAWN_LABEL
        : rule.triggerType === NotificationTriggerType.SCHEDULED_MESSAGE
          ? SCHEDULED_MESSAGE_DEFAULT_NAME
          : rule.triggerType === NotificationTriggerType.HERO_SIGHTED
            ? HERO_SIGHTED_TITLE
            : GENERIC_NOTIFICATION_TITLE);

    const message = rule.world
      ? ruleTestWithWorld(ruleLabel, rule.world)
      : ruleTestWithoutWorld(ruleLabel);

    return {
      title: GENERIC_NOTIFICATION_TITLE,
      message,
      content: message,
      ruleId: rule.id,
      ruleName: rule.name,
      triggerType: rule.triggerType,
      world: rule.world,
    } satisfies JsonObject;
  }

  private renderContent(
    { notificationRule: rule, target }: ContentInput,
    defaultTemplate: string,
    values: Readonly<Record<string, string>>,
  ) {
    const template = rule.contentTemplate ?? defaultTemplate;

    const mentions = this.buildAllowedMentionsForTarget(
      template,
      target.targetType,
    );

    return {
      content: fillTemplate(template, values),
      ...mentions,
      ruleId: rule.id,
      ruleName: rule.name,
      triggerType: rule.triggerType,
      contentTemplate: template,
    };
  }

  private buildAllowedMentionsForTarget(
    template: string,
    targetType: NotificationTargetType,
  ): MentionFields {
    if (targetType === NotificationTargetType.DM) {
      return {};
    }

    const roles = new Set<string>();

    for (const [, id] of template.matchAll(/<@&(\d+)>/g)) {
      if (id) roles.add(id);
    }

    const everyone =
      template.includes("@everyone") || template.includes("@here");

    if (!everyone && roles.size === 0) return {};

    const allowedMentions: DiscordNotificationAllowedMentions = {
      repliedUser: false,
    };

    if (everyone) allowedMentions.parse = ["everyone"];

    if (roles.size) allowedMentions.roles = Array.from(roles);

    return { allowedMentions };
  }

  parseAllowedMentions(value: JsonValue | undefined) {
    if (!isJsonObject(value)) {
      return undefined;
    }

    const parse = parseAllowedMentionList(value.parse);
    const roles = parseStringList(value.roles);
    const users = parseStringList(value.users);

    const repliedUser =
      typeof value.repliedUser === "boolean" ? value.repliedUser : undefined;

    const mentions: DiscordNotificationAllowedMentions = {};

    if (parse && parse.length > 0) mentions.parse = parse;

    if (roles && roles.length > 0) mentions.roles = roles;

    if (users && users.length > 0) mentions.users = users;

    if (repliedUser !== undefined) mentions.repliedUser = repliedUser;

    return Object.keys(mentions).length ? mentions : undefined;
  }
}

export const makeNotificationContent = () => new NotificationContent();

export type NotificationContentModule = ReturnType<
  typeof makeNotificationContent
>;
