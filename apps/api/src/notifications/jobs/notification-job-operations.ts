import { OperationError } from "@lootlog/instrumentation/operation";
import { notificationJobVisibilityFilter } from "../notification-api-key-scope.js";
import { omit } from "es-toolkit";
import { and, asc, desc, eq, getColumns, inArray } from "drizzle-orm";
import { Effect, Schema } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  notificationJobTable,
  notificationRuleTable,
  notificationTargetTable,
} from "#src/database/drizzle/notification.schema";
import {
  InvalidRequestError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import { NotificationJobPayloadSnapshotResponse } from "#src/notifications/notification-response.schema";
import { Error as NotificationError } from "#src/notifications/error";

import { NOTIFICATIONS_HISTORY_RESPONSE_LIMIT } from "#src/notifications/jobs/history";
import {
  NotificationFiltersSchema,
  NotificationJobStatus,
  NotificationOwnerType,
  type NotificationJobStatus as NotificationJobStatusValue,
  type NotificationOwnerType as NotificationOwnerTypeValue,
} from "@lootlog/schema/notifications";

const cancelableStatuses = [
  NotificationJobStatus.PENDING,
  NotificationJobStatus.PROCESSING,
  NotificationJobStatus.BLOCKED,
] as const;

export const finalStatuses: readonly NotificationJobStatus[] = [
  NotificationJobStatus.SENT,
  NotificationJobStatus.FAILED,
  NotificationJobStatus.CANCELED,
];

export interface NotificationJobCancellation {
  readonly cancel: (filters: {
    readonly jobId: string;
  }) => Effect.Effect<void, unknown>;
}

export const makeNotificationJobOperations = (
  database: ApiDatabaseValue,
  cancellation: NotificationJobCancellation,
) => {
  const databaseFailure = (operation: string) => (cause: unknown) =>
    new OperationError({ operation, cause });

  const listByStatuses = (
    ownerType: NotificationOwnerTypeValue,
    ownerId: string,
    statuses: readonly NotificationJobStatusValue[],
    history: boolean,
  ) =>
    Effect.gen(function* () {
      const scopeFilter = yield* notificationJobVisibilityFilter(
        database,
        ownerType === NotificationOwnerType.USER ? ownerId : undefined,
      );

      const query = database
        .select({
          job: omit(getColumns(notificationJobTable), ["discordSendStartedAt"]),
          rule: notificationRuleTable,
          target: notificationTargetTable,
        })
        .from(notificationJobTable)
        .innerJoin(
          notificationRuleTable,
          eq(notificationJobTable.ruleId, notificationRuleTable.id),
        )
        .innerJoin(
          notificationTargetTable,
          eq(notificationJobTable.targetId, notificationTargetTable.id),
        )
        .where(
          and(
            scopeFilter,
            eq(notificationJobTable.ownerType, ownerType),
            eq(notificationJobTable.ownerId, ownerId),
            inArray(notificationJobTable.status, [...statuses]),
          ),
        )
        .orderBy(
          history
            ? desc(notificationJobTable.updatedAt)
            : asc(notificationJobTable.scheduledFor),
        );

      return yield* (
        history ? query.limit(NOTIFICATIONS_HISTORY_RESPONSE_LIMIT) : query
      ).pipe(
        Effect.mapBoth({
          onFailure: databaseFailure("notifications.jobs.list"),
          onSuccess: (rows) =>
            rows.map(({ job, rule, target }) => ({
              ...job,
              payloadSnapshot: Schema.decodeUnknownSync(
                NotificationJobPayloadSnapshotResponse,
              )(job.payloadSnapshot),
              rule: {
                ...rule,
                filters:
                  rule.filters === null
                    ? null
                    : Schema.decodeUnknownSync(NotificationFiltersSchema)(
                        rule.filters,
                      ),
              },
              target,
            })),
        }),
      );
    });

  const list = Effect.fn("notifications.jobs.listOwner")(function* (
    ownerType: NotificationOwnerTypeValue,
    ownerId: string,
  ) {
    const [pending, history] = yield* Effect.all(
      [
        listByStatuses(ownerType, ownerId, cancelableStatuses, false),
        listByStatuses(ownerType, ownerId, finalStatuses, true),
      ],
      { concurrency: 2 },
    );

    return { pending, history };
  });

  const cancelGuild = Effect.fn("notifications.jobs.cancelGuild")(function* (
    guildId: string,
    jobId: string,
  ) {
    const rows = yield* database
      .select({ status: notificationJobTable.status })
      .from(notificationJobTable)
      .where(
        and(
          eq(notificationJobTable.id, jobId),
          eq(notificationJobTable.ownerType, NotificationOwnerType.GUILD),
          eq(notificationJobTable.ownerId, guildId),
        ),
      )
      .limit(1)
      .pipe(Effect.mapError(databaseFailure("notifications.jobs.findGuild")));

    const job = rows[0];

    if (!job) {
      return yield* new ResourceNotFoundError({
        code: NotificationError.NOTIFICATION_JOB_NOT_FOUND,
      });
    }

    if (!cancelableStatuses.some((status) => status === job.status)) {
      return yield* new InvalidRequestError({
        code: NotificationError.ONLY_PENDING_NOTIFICATION_JOBS_CAN_BE_CANCELED,
      });
    }

    yield* cancellation.cancel({ jobId });

    return { success: true as const };
  });

  return {
    cancelGuild,
    listGuild: (guildId: string) =>
      list(NotificationOwnerType.GUILD, guildId).pipe(
        Effect.withSpan("notifications.jobs.listGuild"),
      ),
    listUser: (discordId: string) =>
      list(NotificationOwnerType.USER, discordId).pipe(
        Effect.withSpan("notifications.jobs.listUser"),
      ),
  };
};

export type NotificationJobOperations = ReturnType<
  typeof makeNotificationJobOperations
>;
