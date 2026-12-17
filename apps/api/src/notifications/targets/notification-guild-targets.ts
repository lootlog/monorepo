import {
  OperationError,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import { notificationChannelMetadata } from "#src/notifications/targets/notification-channel-metadata";
import {
  deleteNotificationTargetAndOrphanedRules,
  readNotificationTargetRuleIds,
  readSingleTargetNotificationRuleIds,
  updateNotificationTarget,
} from "#src/notifications/targets/notification-target.repository";
import { and, desc, eq } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  discordLiveBoardTable,
  notificationTargetTable,
} from "#src/database/drizzle/notification.schema";
import type {
  CreateNotificationTargetRequest,
  UpdateNotificationTargetRequest,
} from "#src/contracts/notifications/schemas";
import { Error as NotificationError } from "#src/notifications/error";
import {
  NotificationOwnerType,
  NotificationProvider,
  NotificationTargetType,
} from "@lootlog/schema/notifications";

import {
  InvalidRequestError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";

export interface NotificationGuildChannels {
  readonly selectable: (guildId: string) => Effect.Effect<
    {
      readonly channels: readonly NotificationGuildChannel[];
      readonly syncState: unknown;
    },
    unknown
  >;
}

interface NotificationGuildChannel {
  readonly channelId: string;
  readonly name: string;
  readonly channelType: string;
  readonly requiredPermissions: readonly string[];
  readonly grantedPermissions: readonly string[];
  readonly missingPermissions: readonly string[];
  readonly hasRequiredPermissions: boolean;
  readonly lastSyncedAt: string | Date;
}

export interface NotificationPendingJobs {
  readonly cancel: (filters: {
    readonly targetId?: number;
    readonly ruleId?: number;
  }) => Effect.Effect<void, unknown>;
}

export const makeNotificationGuildTargets = (
  database: ApiDatabaseValue,
  channels: NotificationGuildChannels,
  jobs: NotificationPendingJobs,
) => {
  const databaseFailure = (operation: string) => (cause: unknown) =>
    new OperationError({ operation, cause });

  const find = (guildId: string, targetId: number) =>
    database
      .select()
      .from(notificationTargetTable)
      .where(
        and(
          eq(notificationTargetTable.id, targetId),
          eq(notificationTargetTable.ownerType, NotificationOwnerType.GUILD),
          eq(notificationTargetTable.ownerId, guildId),
        ),
      )
      .limit(1)
      .pipe(
        Effect.mapError(databaseFailure("notifications.targets.find")),
        Effect.flatMap((rows) =>
          rows[0]
            ? Effect.succeed(rows[0])
            : Effect.fail(
                new ResourceNotFoundError({
                  code: NotificationError.NOTIFICATION_TARGET_NOT_FOUND,
                }),
              ),
        ),
      );

  const list = Effect.fn("notifications.guildTargets.list")(function* (
    guildId: string,
  ) {
    const rows = yield* database
      .select()
      .from(notificationTargetTable)
      .where(
        and(
          eq(notificationTargetTable.ownerType, NotificationOwnerType.GUILD),
          eq(notificationTargetTable.ownerId, guildId),
        ),
      )
      .orderBy(
        desc(notificationTargetTable.active),
        desc(notificationTargetTable.updatedAt),
      )
      .pipe(Effect.mapError(databaseFailure("notifications.targets.list")));

    return rows;
  });

  const create = Effect.fn("notifications.guildTargets.create")(function* (
    guildId: string,
    data: CreateNotificationTargetRequest,
  ) {
    if (data.targetType !== NotificationTargetType.CHANNEL) {
      return yield* new InvalidRequestError({
        code: NotificationError.GUILD_TARGETS_MUST_BE_CHANNELS,
      });
    }

    if (!data.externalId) {
      return yield* new InvalidRequestError({
        code: NotificationError.GUILD_CHANNEL_TARGET_REQUIRES_EXTERNAL_ID,
      });
    }

    const available = yield* channels.selectable(guildId);

    const selected = available.channels.find(
      (channel) => channel.channelId === data.externalId,
    );

    if (!selected) {
      return yield* new InvalidRequestError({
        code: NotificationError.SELECTED_DISCORD_CHANNEL_NOT_AVAILABLE,
      });
    }

    const now = new Date(yield* Clock.currentTimeMillis);

    const rows = yield* database
      .insert(notificationTargetTable)
      .values({
        ownerType: NotificationOwnerType.GUILD,
        ownerId: guildId,
        provider: NotificationProvider.DISCORD,
        targetType: NotificationTargetType.CHANNEL,
        externalId: data.externalId,
        displayName: data.displayName ?? selected.name,
        guildName: null,
        metadata: notificationChannelMetadata(selected),
        active: true,
        canSend: selected.hasRequiredPermissions,
        lastSyncedAt: new Date(selected.lastSyncedAt),
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          notificationTargetTable.ownerType,
          notificationTargetTable.ownerId,
          notificationTargetTable.provider,
          notificationTargetTable.targetType,
          notificationTargetTable.externalId,
        ],
        set: {
          displayName: data.displayName ?? selected.name,
          metadata: notificationChannelMetadata(selected),
          active: true,
          canSend: selected.hasRequiredPermissions,
          lastSyncedAt: new Date(selected.lastSyncedAt),
          updatedAt: now,
        },
      })
      .returning()
      .pipe(Effect.mapError(databaseFailure("notifications.targets.create")));

    const target = rows[0];

    if (!target) {
      return yield* new OperationError({
        operation: "notifications.targets.create.returning",
        cause: "Notification target was not returned",
      });
    }

    return target;
  });

  const update = Effect.fn("notifications.guildTargets.update")(function* (
    guildId: string,
    targetId: number,
    data: UpdateNotificationTargetRequest,
  ) {
    yield* find(guildId, targetId);

    const rows = yield* updateNotificationTarget(
      database,
      targetId,
      NotificationOwnerType.GUILD,
      guildId,
      data,
    ).pipe(Effect.mapError(databaseFailure("notifications.targets.update")));

    if (data.active === false) yield* jobs.cancel({ targetId });

    return rows[0] ?? null;
  });

  const removeById = Effect.fn("notifications.guildTargets.deleteById")(
    function* (targetId: number) {
      const ruleIds = yield* readNotificationTargetRuleIds(
        database,
        targetId,
      ).pipe(
        Effect.mapError(databaseFailure("notifications.targets.ruleLinks")),
      );

      const orphanedRuleIds = yield* readSingleTargetNotificationRuleIds(
        database,
        ruleIds,
      ).pipe(
        Effect.mapError(databaseFailure("notifications.targets.ruleCounts")),
      );

      yield* jobs.cancel({ targetId });
      yield* Effect.forEach(
        orphanedRuleIds,
        (ruleId) => jobs.cancel({ ruleId }),
        {
          concurrency: "unbounded",
          discard: true,
        },
      );
      yield* deleteNotificationTargetAndOrphanedRules(
        database,
        targetId,
        orphanedRuleIds,
      ).pipe(
        Effect.mapError(databaseFailure("notifications.targets.delete")),
        withAdapterSpan(
          "notifications.targets.delete.transaction",
          "notifications.drizzle",
        ),
      );

      return { success: true as const };
    },
  );

  const remove = Effect.fn("notifications.guildTargets.delete")(function* (
    guildId: string,
    targetId: number,
  ) {
    yield* find(guildId, targetId);

    return yield* removeById(targetId);
  });

  const removeChannel = Effect.fn("notifications.guildTargets.deleteChannel")(
    function* (guildId: string, channelId: string) {
      yield* database
        .delete(discordLiveBoardTable)
        .where(
          and(
            eq(discordLiveBoardTable.guildId, guildId),
            eq(discordLiveBoardTable.channelId, channelId),
          ),
        )
        .pipe(
          Effect.mapError(
            databaseFailure("notifications.targets.deleteChannelBoards"),
          ),
        );

      const rows = yield* database
        .select({ id: notificationTargetTable.id })
        .from(notificationTargetTable)
        .where(
          and(
            eq(notificationTargetTable.ownerType, NotificationOwnerType.GUILD),
            eq(notificationTargetTable.ownerId, guildId),
            eq(
              notificationTargetTable.targetType,
              NotificationTargetType.CHANNEL,
            ),
            eq(notificationTargetTable.externalId, channelId),
          ),
        )
        .pipe(
          Effect.mapError(
            databaseFailure("notifications.targets.findDeletedChannel"),
          ),
        );

      yield* Effect.forEach(rows, ({ id }) => removeById(id), {
        concurrency: 1,
        discard: true,
      });
    },
  );

  return {
    available: channels.selectable,
    create,
    list,
    remove,
    removeChannel,
    update,
  };
};

export type NotificationGuildTargets = ReturnType<
  typeof makeNotificationGuildTargets
>;
