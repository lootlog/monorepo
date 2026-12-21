import type { OperationError } from "@lootlog/instrumentation/operation";
import { Effect } from "effect";
import type {
  NotificationDeliveryUpdate,
  NotificationJobStore,
} from "#src/notifications/jobs/notification-job.repository";
import type { NotificationJobScheduler } from "#src/notifications/jobs/notification-job-scheduler";
import { NOTIFICATION_DELIVERY_ATTEMPTS } from "#src/notifications/jobs/dispatch-queue";
import type { NotificationJobFinalization } from "#src/notifications/jobs/notification-job-finalization";
import {
  type DiscordNotificationDeliveryResult,
  NotificationJobStatus,
  NotificationOwnerType,
} from "@lootlog/schema/notifications";

type NotificationDeliveryJob = NonNullable<
  Effect.Success<ReturnType<NotificationJobStore["findJob"]>>
>;

export interface NotificationDeliveryStore {
  readonly find: (
    jobId: string,
  ) => Effect.Effect<NotificationDeliveryJob | null, unknown, never>;
  readonly record: (
    options: NotificationDeliveryUpdate,
  ) => Effect.Effect<boolean, OperationError>;
}

const DELETED_CHANNEL_ERROR_CODES: ReadonlySet<string> = new Set([
  "10003",
  "CHANNEL_NOT_FOUND",
]);

const isDeletedChannel = (
  job: NotificationDeliveryJob,
  event: DiscordNotificationDeliveryResult,
) =>
  !event.success &&
  job.ownerType === NotificationOwnerType.GUILD &&
  DELETED_CHANNEL_ERROR_CODES.has(event.errorCode ?? "");

const deliveredGathering = (
  job: NotificationDeliveryJob,
  event: DiscordNotificationDeliveryResult,
) =>
  job.sourceEntityType === "party-gathering" &&
  job.sourceEntityId &&
  job.ownerType === NotificationOwnerType.GUILD &&
  event.success
    ? {
        guildId: job.ownerId,
        notificationId: job.sourceEntityId,
        jobId: job.id,
      }
    : undefined;

export const makeNotificationDeliveryResult = (
  store: NotificationDeliveryStore,
  scheduler: Pick<NotificationJobScheduler, "enqueue">,
  finalize: NotificationJobFinalization,
  removeGuildTarget: (
    guildId: string,
    targetId: number,
  ) => Effect.Effect<void, unknown>,
) =>
  Effect.fn("notifications.deliveryResult")(function* (
    event: DiscordNotificationDeliveryResult,
  ) {
    const job = yield* store.find(event.notificationJobId);

    if (
      !job ||
      job.status === NotificationJobStatus.CANCELED ||
      event.attempt !== job.attemptCount
    )
      return;

    const gathering = deliveredGathering(job, event);

    if (job.status === NotificationJobStatus.SENT) return gathering;

    const channelDeleted = isDeletedChannel(job, event);

    if (job.status === NotificationJobStatus.FAILED && !event.success) {
      if (channelDeleted) yield* removeGuildTarget(job.ownerId, job.targetId);

      return;
    }

    if (!event.success && job.status !== NotificationJobStatus.PROCESSING)
      return;
    const deliveredAt = new Date(event.deliveredAt);

    const current = {
      jobId: job.id,
      targetId: job.targetId,
      attempt: job.attemptCount,
    };

    if (event.success) {
      const recorded = yield* store.record({
        ...current,
        job: {
          status: NotificationJobStatus.SENT,
          processedAt: deliveredAt,
          providerMessageId: event.providerMessageId ?? null,
          lastError: null,
        },
        target: { lastDeliveryAt: deliveredAt, lastDeliveryError: null },
      });

      if (!recorded) return;
      yield* finalize(job);

      return gathering;
    }

    const failure =
      event.errorMessage ?? event.errorCode ?? "Notification delivery failed";

    const shouldRetry =
      event.retryable && job.attemptCount < NOTIFICATION_DELIVERY_ATTEMPTS;

    const recorded = yield* store.record({
      ...current,
      target: { lastDeliveryError: failure },
      job: shouldRetry
        ? {
            status: NotificationJobStatus.PENDING,
            discordSendStartedAt: null,
            lastError: failure,
          }
        : {
            status: NotificationJobStatus.FAILED,
            processedAt: deliveredAt,
            lastError: failure,
          },
    });

    if (!recorded) return;

    if (shouldRetry) {
      yield* scheduler.enqueue(
        job.id,
        Math.max(30_000, job.attemptCount * 30_000),
      );

      return;
    }

    yield* finalize(job);

    if (channelDeleted) yield* removeGuildTarget(job.ownerId, job.targetId);
  });
