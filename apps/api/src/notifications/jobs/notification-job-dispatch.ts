import { isPersonalDigest } from "#src/notifications/rules/notification-rule-policy";
import { isObjectRecord } from "@lootlog/schema/records";
import type { NotificationContentModule } from "#src/notifications/content/notification-content.service";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Clock, Effect, Option, Predicate, Result, Schema } from "effect";
import type { NotificationJobStore } from "#src/notifications/jobs/notification-job.repository";
import type { NotificationJobFinalization } from "#src/notifications/jobs/notification-job-finalization";
import {
  type DiscordNotificationSendCommand,
  NotificationJobStatus,
  NotificationOwnerType,
  DiscordNotificationSendCommandSchema,
} from "@lootlog/schema/notifications";
import { isJsonObject, type JsonValue } from "#src/database/json";
import { NOTIFICATION_DELIVERY_ATTEMPTS } from "#src/notifications/jobs/dispatch-queue";
import type { NotificationImages } from "#src/notifications/content/notification-images";

export type NotificationDispatchJob = NonNullable<
  Effect.Success<ReturnType<NotificationJobStore["findDispatchJob"]>>
>;

type NotificationDispatchStore = Pick<
  NotificationJobStore,
  "findDispatchJob" | "claimJob" | "failClaim" | "blockJob" | "cancelJob"
>;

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

const matchesRecipient = ({
  rule,
  target,
  ownerType,
  ownerId,
}: NotificationDispatchJob) =>
  rule.ownerType === ownerType &&
  rule.ownerId === ownerId &&
  target.ownerType === ownerType &&
  target.ownerId === ownerId &&
  (ownerType === "GUILD"
    ? target.targetType === "CHANNEL" && rule.guildId === ownerId
    : target.targetType === "DM" && target.externalId === ownerId);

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
  DiscordNotificationSendCommandSchema.fields.buttons,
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

  const threadName = createThread
    ? (Predicate.isString(payload.metadata?.threadName) &&
        payload.metadata.threadName.trim()) ||
      payload.title
    : undefined;

  const content = payload.content?.trim()
    ? payload.content
    : payload.title.trim()
      ? `**${payload.title}**\n${payload.message}`
      : payload.message;

  const buttons = Option.getOrUndefined(
    decodeButtons(payload.metadata?.buttons),
  );

  return {
    notificationJobId: job.id,
    guildId: job.ownerType === NotificationOwnerType.GUILD ? job.ownerId : null,
    content,
    attempt: job.attemptCount + 1,
    allowedMentions,
    target: {
      externalId: job.target.externalId,
      targetType: job.target.targetType,
    },
    files: files?.length ? files : undefined,
    buttons,
    createThread,
    threadName,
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
    const job = yield* store.findDispatchJob(jobId, attempt.retrying);

    if (!job) return;

    const block = (reason: string) =>
      store.blockJob(job.id, reason, attempt.retrying, job.attemptCount);

    if (
      job.sourceEntityType === "loot" &&
      !(yield* permissions.canReadLootSource(job.id, job.ownerId))
    ) {
      return yield* block("Loot source is no longer visible");
    }

    if (isPersonalDigest(job.rule.ownerType, job.rule.triggerType)) {
      return yield* block("Periodic digests require an Organization");
    }

    const blockedReason = targetBlockedReason(job.target);

    if (blockedReason) return yield* block(blockedReason);

    if (job.ownerType === NotificationOwnerType.GUILD) {
      if (!(yield* permissions.isOrganizationOperational(job.ownerId))) {
        const canceled = yield* store.cancelJob(
          job.id,
          "Organization is inactive or suspended",
          attempt.retrying,
          job.attemptCount,
        );

        if (canceled) yield* finalize(job);

        return;
      }

      const permitted = yield* permissions.hasRequiredGuildPermissions(
        job.ownerId,
      );

      if (!permitted) return yield* block("Missing Discord bot permissions");
    }

    if (!matchesRecipient(job))
      return yield* block("Notification recipient does not match the owner");

    if (!(yield* store.claimJob(job.id, attempt.retrying, job.attemptCount)))
      return;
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
