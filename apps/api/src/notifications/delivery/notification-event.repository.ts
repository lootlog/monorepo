import { readNotificationRuleTargets } from "#src/notifications/targets/notification-target.repository";
import { and, asc, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  notificationJobTable,
  notificationRuleTable,
  notificationTargetTable,
  watchedItemTable,
} from "#src/database/drizzle/notification.schema";
import { timerTable } from "#src/database/drizzle/timer.schema";
import type { NotificationTriggerType } from "@lootlog/schema/notifications";

const guildWorldRuleCondition = (
  triggerType: NotificationTriggerType,
  guildId: string,
  world: string | null,
) =>
  and(
    eq(notificationRuleTable.ownerType, "GUILD"),
    eq(notificationRuleTable.ownerId, guildId),
    eq(notificationRuleTable.guildId, guildId),
    eq(notificationRuleTable.enabled, true),
    eq(notificationRuleTable.triggerType, triggerType),
    world === null
      ? undefined
      : or(
          isNull(notificationRuleTable.world),
          eq(notificationRuleTable.world, world),
        ),
  );

export const makeNotificationEventStore = (database: ApiDatabaseValue) => {
  const timerRules = (guildId: string, world: string) =>
    database
      .select()
      .from(notificationRuleTable)
      .where(guildWorldRuleCondition("TIMER_BEFORE_SPAWN", guildId, world));

  const guildWorldRules = (
    triggerType: Extract<
      NotificationTriggerType,
      | "HERO_SIGHTED"
      | "LOOT_DRAW_RESOLVED"
      | "BINGO_MILESTONE"
      | "GUILD_LOOT_DROPPED"
      | "PARTY_GATHERING_CREATED"
    >,
    guildId: string,
    world: string | null,
  ) =>
    Effect.gen(function* () {
      const rules = yield* database
        .select()
        .from(notificationRuleTable)
        .where(guildWorldRuleCondition(triggerType, guildId, world));

      const targets = yield* readNotificationRuleTargets(
        database,
        rules.map(({ id }) => id),
      );

      return rules.map((rule) => ({
        ...rule,
        targets: targets.get(rule.id) ?? [],
      }));
    });

  const watchedItemsForLoot = (itemIds: ReadonlyArray<number>, world: string) =>
    Effect.gen(function* () {
      if (itemIds.length === 0) return [];

      const rows = yield* database
        .select({ watchedItem: watchedItemTable, rule: notificationRuleTable })
        .from(watchedItemTable)
        .innerJoin(
          notificationRuleTable,
          eq(watchedItemTable.notificationRuleId, notificationRuleTable.id),
        )
        .where(
          and(
            eq(watchedItemTable.enabled, true),
            inArray(watchedItemTable.itemId, itemIds),
            eq(watchedItemTable.world, world),
            eq(notificationRuleTable.enabled, true),
            eq(notificationRuleTable.triggerType, "WATCHED_ITEM_DROPPED"),
            eq(notificationRuleTable.world, world),
          ),
        );

      const targets = yield* readNotificationRuleTargets(
        database,
        rows.map(({ rule }) => rule.id),
      );

      return rows
        .filter(({ rule }) => (targets.get(rule.id)?.length ?? 0) > 0)
        .map(({ watchedItem, rule }) => ({
          ...watchedItem,
          notificationRule: {
            ...rule,
            targets: targets.get(rule.id) ?? [],
          },
        }));
    });

  const timersForRule = (guildId: string, world: string | null) =>
    database
      .select({
        npcId: timerTable.npcId,
        world: timerTable.world,
        timerKey: timerTable.timerKey,
        minSpawnTime: timerTable.minSpawnTime,
        maxSpawnTime: timerTable.maxSpawnTime,
        npc: timerTable.npc,
      })
      .from(timerTable)
      .where(
        and(
          eq(timerTable.guildId, guildId),
          isNull(timerTable.deletedAt),
          world ? eq(timerTable.world, world) : undefined,
        ),
      )
      .orderBy(asc(timerTable.minSpawnTime))
      .limit(50);

  const sentJobsBySourceEvent = (sourceEventId: string, jobId?: string) =>
    database
      .select({
        jobId: notificationJobTable.id,
        providerMessageId: notificationJobTable.providerMessageId,
        targetId: notificationTargetTable.id,
        targetExternalId: notificationTargetTable.externalId,
        targetType: notificationTargetTable.targetType,
        ruleId: notificationRuleTable.id,
        ownerType: notificationRuleTable.ownerType,
        ownerId: notificationRuleTable.ownerId,
        guildId: notificationRuleTable.guildId,
      })
      .from(notificationJobTable)
      .innerJoin(
        notificationTargetTable,
        eq(notificationJobTable.targetId, notificationTargetTable.id),
      )
      .innerJoin(
        notificationRuleTable,
        eq(notificationJobTable.ruleId, notificationRuleTable.id),
      )
      .where(
        and(
          eq(notificationJobTable.sourceEventId, sourceEventId),
          jobId ? eq(notificationJobTable.id, jobId) : undefined,
          eq(notificationJobTable.status, "SENT"),
          isNotNull(notificationJobTable.providerMessageId),
        ),
      );

  return {
    guildWorldRules,
    timerRules,
    timersForRule,
    watchedItemsForLoot,
    sentJobsBySourceEvent,
  };
};

export type NotificationEventStore = ReturnType<
  typeof makeNotificationEventStore
>;
