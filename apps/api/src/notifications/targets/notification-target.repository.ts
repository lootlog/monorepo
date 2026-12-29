import { Error as NotificationError } from "#src/notifications/error";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import type { NotificationPendingJobs } from "./notification-guild-targets.js";
import {
  OperationError,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import { and, count, eq, inArray } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  notificationRuleTable,
  notificationRuleTargetTable,
  notificationTargetTable,
} from "#src/database/drizzle/notification.schema";

import type { NotificationOwnerType } from "@lootlog/schema/notifications";
import type { UpdateNotificationTargetRequest } from "#src/contracts/notifications/schemas";

export const readNotificationRuleTargets = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  ruleIds: readonly number[],
) {
  const rows =
    ruleIds.length === 0
      ? []
      : yield* database
          .select({
            link: notificationRuleTargetTable,
            target: notificationTargetTable,
          })
          .from(notificationRuleTargetTable)
          .innerJoin(
            notificationTargetTable,
            eq(
              notificationRuleTargetTable.targetId,
              notificationTargetTable.id,
            ),
          )
          .where(inArray(notificationRuleTargetTable.ruleId, ruleIds));

  return Map.groupBy(
    rows.map(({ link, target }) => ({ ...link, target })),
    (target) => target.ruleId,
  );
});

export const findNotificationTarget = (
  database: typeof ApiDatabase.Service,
  targetId: number,
  ownerType: NotificationOwnerType,
  ownerId: string,
) =>
  database
    .select()
    .from(notificationTargetTable)
    .where(
      and(
        eq(notificationTargetTable.id, targetId),
        eq(notificationTargetTable.ownerType, ownerType),
        eq(notificationTargetTable.ownerId, ownerId),
      ),
    )
    .limit(1)
    .pipe(Effect.map((rows) => rows[0]));

export const requireNotificationTarget = <Target>(target: Target | undefined) =>
  target
    ? Effect.succeed(target)
    : Effect.fail(
        new ResourceNotFoundError({
          code: NotificationError.NOTIFICATION_TARGET_NOT_FOUND,
        }),
      );

export const updateNotificationTarget = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  targetId: number,
  ownerType: NotificationOwnerType,
  ownerId: string,
  data: UpdateNotificationTargetRequest,
) {
  const displayName = Object.hasOwn(data, "displayName")
    ? { displayName: data.displayName ?? null }
    : {};

  return yield* database
    .update(notificationTargetTable)
    .set({
      ...displayName,
      active: data.active,
      updatedAt: new Date(yield* Clock.currentTimeMillis),
    })
    .where(
      and(
        eq(notificationTargetTable.id, targetId),
        eq(notificationTargetTable.ownerType, ownerType),
        eq(notificationTargetTable.ownerId, ownerId),
      ),
    )
    .returning();
});

const readNotificationTargetRuleIds = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  targetId: number,
) {
  const links = yield* database
    .select({ ruleId: notificationRuleTargetTable.ruleId })
    .from(notificationRuleTargetTable)
    .where(eq(notificationRuleTargetTable.targetId, targetId));

  return links.map(({ ruleId }) => ruleId);
});

const readSingleTargetNotificationRuleIds = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  ruleIds: readonly number[],
) {
  if (ruleIds.length === 0) return [];

  const counts = yield* database
    .select({ ruleId: notificationRuleTargetTable.ruleId, value: count() })
    .from(notificationRuleTargetTable)
    .where(inArray(notificationRuleTargetTable.ruleId, ruleIds))
    .groupBy(notificationRuleTargetTable.ruleId);

  return counts.filter(({ value }) => value === 1).map(({ ruleId }) => ruleId);
});

const deleteNotificationTargetAndOrphanedRules = (
  database: typeof ApiDatabase.Service,
  targetId: number,
  orphanedRuleIds: readonly number[],
) =>
  database.transaction((transaction) =>
    Effect.gen(function* () {
      yield* transaction
        .delete(notificationTargetTable)
        .where(eq(notificationTargetTable.id, targetId));

      if (orphanedRuleIds.length > 0) {
        yield* transaction
          .delete(notificationRuleTable)
          .where(inArray(notificationRuleTable.id, orphanedRuleIds));
      }
    }),
  );

export const removeNotificationTarget = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  jobs: Pick<NotificationPendingJobs, "cancel">,
  targetId: number,
  scope: "notifications.targets" | "notifications.userTargets",
) {
  const databaseFailure = (operation: string) => (cause: unknown) =>
    new OperationError({ operation: `${scope}.${operation}`, cause });

  const ruleIds = yield* readNotificationTargetRuleIds(database, targetId).pipe(
    Effect.mapError(databaseFailure("ruleLinks")),
  );

  const orphanedRuleIds = yield* readSingleTargetNotificationRuleIds(
    database,
    ruleIds,
  ).pipe(Effect.mapError(databaseFailure("ruleCounts")));

  yield* jobs.cancel({ targetId });
  yield* Effect.forEach(orphanedRuleIds, (ruleId) => jobs.cancel({ ruleId }), {
    concurrency: "unbounded",
    discard: true,
  });
  yield* deleteNotificationTargetAndOrphanedRules(
    database,
    targetId,
    orphanedRuleIds,
  ).pipe(
    Effect.mapError(databaseFailure("delete")),
    withAdapterSpan(`${scope}.delete.transaction`, "notifications.drizzle"),
  );

  return { success: true as const };
});
