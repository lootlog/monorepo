import type { OperationError } from "@lootlog/instrumentation/operation";
import { isObjectRecord } from "@lootlog/schema/records";
import type { NotificationContentModule } from "#src/notifications/content/notification-content.service";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Clock, Effect, Option, Predicate, Result, Schema } from "effect";
import type {
  NotificationJobStore,
  NotificationJobWithRelations,
} from "#src/notifications/jobs/notification-job.repository";
import type { NotificationJobFinalization } from "#src/notifications/jobs/notification-job-finalization";
import {
  type DiscordNotificationSendCommand,
  NotificationJobStatus,
  NotificationOwnerType,
  NotificationProvider,
} from "@lootlog/schema/notifications";
import { isJsonObject, type JsonValue } from "#src/database/json";
import { NOTIFICATION_DELIVERY_ATTEMPTS } from "#src/notifications/jobs/dispatch-queue";
import type { NotificationImages } from "#src/notifications/content/notification-images";

export type NotificationDispatchJob = NotificationJobWithRelations;

export interface NotificationDispatchStore {
  readonly find: (
    jobId: string,
  ) => Effect.Effect<NotificationDispatchJob | null, unknown, never>;
  readonly update: (
    jobId: string,
    values: Parameters<NotificationJobStore["updateJob"]>[1],
  ) => Effect.Effect<void, OperationError>;
  readonly claim: (
    ...args: Parameters<NotificationJobStore["claimJob"]>
  ) => Effect.Effect<boolean, unknown, never>;
  readonly failClaim: (
    ...args: Parameters<NotificationJobStore["failClaim"]>
  ) => Effect.Effect<boolean, unknown, never>;
  readonly cancel: (
    ...args: Parameters<NotificationJobStore["cancelJob"]>
  ) => ReturnType<NotificationJobStore["cancelJob"]>;
  readonly block: (
    ...args: Parameters<NotificationJobStore["blockJob"]>
  ) => Effect.Effect<void, OperationError>;
}

export interface NotificationDispatchAttempt {
  readonly retrying: boolean;
}

export interface NotificationDispatchPermissions {
  readonly canReadLootSource: (
    jobId: string,
    discordId: string,
  ) => Effect.Effect<boolean, unknown, never>;
  readonly hasRequiredGuildPermissions: (
    guildId: string,
  ) => Effect.Effect<boolean, unknown, never>;
  readonly isOrganizationOperational: (
    guildId: string,
  ) => Effect.Effect<boolean, unknown, never>;
}

export interface NotificationDispatchPublisher {
  readonly publish: (
    payload: DiscordNotificationSendCommand,
  ) => Effect.Effect<void, unknown, never>;
}

export class NotificationJobDispatchFailure extends TaggedErrorClass<
  NotificationJobDispatchFailure,
  { readonly brand: unique symbol }
>()("NotificationJobDispatchFailure", {
  operation: Schema.String,
  jobId: Schema.String,
  cause: Schema.Defect(),
}) {}

const targetBlockedReason = (target: NotificationDispatchJob["target"]) => {
  if (!target.active) return "Notification target is disabled";

  if (target.canSend) return null;
  const metadata = isObjectRecord(target.metadata) ? target.metadata : null;

  const missingPermissions = Array.isArray(metadata?.missingPermissions)
    ? metadata.missingPermissions.filter(
        (permission): permission is string => typeof permission === "string",
      )
    : [];

  return missingPermissions.length === 0
    ? "Discord channel is missing required permissions"
    : `Discord channel is missing required permissions: ${missingPermissions.join(", ")}`;
};

const errorMessage = (cause: unknown) =>
  cause && typeof cause === "object" && "message" in cause
    ? String(cause.message)
    : String(cause);

const parseDispatchPayload = (value: JsonValue) => {
  const payload = isJsonObject(value) ? value : undefined;

  return {
    content: typeof payload?.content === "string" ? payload.content : undefined,
    title: typeof payload?.title === "string" ? payload.title : "Powiadomienie",
    message:
      typeof payload?.message === "string"
        ? payload.message
        : "Masz nowe powiadomienie",
    metadata: payload,
  };
};

const decodeButtons = Schema.decodeUnknownOption(
  Schema.Array(
    Schema.Struct({
      label: Schema.String,
      url: Schema.String,
    }),
  ),
);

const buildDiscordSendCommand = (
  job: NotificationDispatchJob,
  payload: ReturnType<typeof parseDispatchPayload>,
  allowedMentions: DiscordNotificationSendCommand["allowedMentions"],
  files: DiscordNotificationSendCommand["files"],
): DiscordNotificationSendCommand => {
  const ruleFilters = isJsonObject(job.rule.filters)
    ? job.rule.filters
    : undefined;

  const createThread =
    ruleFilters?.createThread === true ||
    payload.metadata?.createThread === true
      ? true
      : undefined;

  const threadName = Predicate.isString(payload.metadata?.threadName)
    ? payload.metadata.threadName
    : createThread
      ? payload.title
      : undefined;

  const editMessageId = Predicate.isString(payload.metadata?.editMessageId)
    ? payload.metadata.editMessageId
    : undefined;

  const buttons = Option.getOrUndefined(
    decodeButtons(payload.metadata?.buttons),
  );

  return {
    notificationJobId: job.id,
    provider: NotificationProvider.DISCORD,
    ownerType: job.ownerType,
    ownerId: job.ownerId,
    guildId: job.rule.guildId,
    ...payload,
    allowedMentions,
    target: {
      targetId: String(job.target.id),
      externalId: job.target.externalId,
      targetType: job.target.targetType,
    },
    files,
    buttons,
    createThread,
    threadName,
    editMessageId,
  };
};

export const makeNotificationJobDispatch = (
  store: NotificationDispatchStore,
  permissions: NotificationDispatchPermissions,
  publisher: NotificationDispatchPublisher,
  finalize: NotificationJobFinalization,
  parseAllowedMentions: NotificationContentModule["parseAllowedMentions"],
  images: NotificationImages,
  buildDigest?: (
    job: NotificationDispatchJob,
  ) => Effect.Effect<
    { readonly title: string; readonly content: string } | null,
    unknown
  >,
) => {
  const resolvePayload = (job: NotificationDispatchJob) => {
    const base = parseDispatchPayload(job.payloadSnapshot);

    if (job.rule.triggerType !== "PERIODIC_DIGEST" || !buildDigest) {
      return Effect.succeed(base);
    }

    return buildDigest(job).pipe(
      Effect.catchCause(() => Effect.succeed(null)),
      Effect.map((digest) =>
        digest
          ? { ...base, title: digest.title, content: digest.content }
          : base,
      ),
    );
  };

  return Effect.fn("notifications.jobs.dispatch")(function* (
    jobId: string,
    attempt: NotificationDispatchAttempt,
  ) {
    const job = yield* store.find(jobId);

    if (
      !job ||
      job.status === NotificationJobStatus.SENT ||
      job.status === NotificationJobStatus.FAILED ||
      job.status === NotificationJobStatus.CANCELED
    ) {
      return;
    }

    if (
      job.sourceEntityType === "loot" &&
      !(yield* permissions.canReadLootSource(job.id, job.ownerId))
    ) {
      yield* store.block(
        job.id,
        "Loot source is no longer visible",
        attempt.retrying,
      );

      return;
    }

    const blockedReason = targetBlockedReason(job.target);

    if (blockedReason) {
      yield* store.block(job.id, blockedReason, attempt.retrying);

      return;
    }

    if (job.ownerType === NotificationOwnerType.GUILD) {
      if (!(yield* permissions.isOrganizationOperational(job.ownerId))) {
        const canceled = yield* store.cancel(
          job.id,
          "Organization is inactive or suspended",
          attempt.retrying,
        );

        if (canceled) yield* finalize(job);

        return;
      }

      const permitted = yield* permissions.hasRequiredGuildPermissions(
        job.ownerId,
      );

      if (!permitted) {
        yield* store.block(
          job.id,
          "Missing Discord bot permissions",
          attempt.retrying,
        );

        return;
      }
    }

    if (!(yield* store.claim(job.id, attempt.retrying))) return;
    const payload = yield* resolvePayload(job);

    const files = yield* images.filesFor(payload.metadata);

    const published = yield* publisher
      .publish(
        buildDiscordSendCommand(
          job,
          payload,
          parseAllowedMentions(payload.metadata?.allowedMentions),
          files,
        ),
      )
      .pipe(Effect.result);

    if (Result.isSuccess(published)) return;
    const message = errorMessage(published.failure);
    const attemptCount = job.attemptCount + 1;
    const finalAttempt = attemptCount >= NOTIFICATION_DELIVERY_ATTEMPTS;

    const failed = yield* store.failClaim(job.id, attemptCount, {
      status: finalAttempt
        ? NotificationJobStatus.FAILED
        : NotificationJobStatus.PENDING,
      lastError: `AMQP publish failed: ${message}`,
      processedAt: finalAttempt
        ? new Date(yield* Clock.currentTimeMillis)
        : null,
    });

    if (!failed) return;

    if (finalAttempt) yield* finalize(job);

    return yield* new NotificationJobDispatchFailure({
      operation: "publish",
      jobId: job.id,
      cause: published.failure,
    });
  });
};
