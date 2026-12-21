import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Clock, type Duration, Effect, Result, Schedule, Schema } from "effect";
import { RabbitRoutingKey as RoutingKey } from "@lootlog/protocol/rabbit/topology";
import {
  NotificationTargetType,
  type DiscordNotificationDeliveryResult,
  type DiscordNotificationEditCommandSchema,
  type DiscordNotificationSendCommand,
} from "@lootlog/schema/notifications";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
} from "discord.js";
import {
  discordErrorCode,
  isRetryableDiscordError,
  isRetryableDiscordSendError,
} from "./non-retryable-discord-error-codes.js";
import type { EventPublisher } from "@lootlog/messaging";

const discordMessageLimit = 2000;

const DeliveryOperation = Schema.Literals([
  "fetch-channel",
  "resolve-channel",
  "edit",
  "thread",
  "create-dm",
  "publish",
  "send",
]);

type DeliveryOperation = typeof DeliveryOperation.Type;

class DiscordDeliveryFailure extends TaggedErrorClass<
  DiscordDeliveryFailure,
  { readonly brand: unique symbol }
>()("DiscordDeliveryFailure", {
  operation: DeliveryOperation,
  errorCode: Schema.String,
  reason: Schema.String,
  retryable: Schema.Boolean,
}) {}

const truncateToDiscordLimit = (content: string) =>
  content.length <= discordMessageLimit
    ? content
    : `${content.slice(0, discordMessageLimit - 1)}…`;

const messageNonce = (notificationJobId: string) =>
  new Bun.CryptoHasher("sha256")
    .update(notificationJobId)
    .digest("hex")
    .slice(0, 25);

const messageComponents = (command: DiscordNotificationSendCommand) => {
  if (!command.buttons || command.buttons.length === 0) return undefined;

  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      command.buttons
        .slice(0, 5)
        .map(({ label, url }) =>
          new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel(label.slice(0, 80))
            .setURL(url),
        ),
    ),
  ];
};

const messageOptions = (command: DiscordNotificationSendCommand) => ({
  content: truncateToDiscordLimit(command.content),
  allowedMentions:
    command.target.targetType === NotificationTargetType.DM
      ? undefined
      : (command.allowedMentions ?? { parse: [] }),
  nonce: messageNonce(command.notificationJobId),
  enforceNonce: true,
  components: messageComponents(command),
  files: command.files?.map(({ name, base64 }) => ({
    attachment: Buffer.from(base64, "base64"),
    name,
  })),
});

const deliveryFailure = (
  operation: DeliveryOperation,
  cause: unknown,
  options?: { retryable?: boolean; errorCode?: string },
) =>
  new DiscordDeliveryFailure({
    operation,
    errorCode: options?.errorCode ?? discordErrorCode(cause),
    reason: cause instanceof Error ? cause.message : String(cause),
    retryable:
      options?.retryable ??
      (operation === "send"
        ? isRetryableDiscordSendError(cause)
        : isRetryableDiscordError(cause)),
  });

type DeliveryMessage = {
  readonly id: string;
  readonly startThread?: (options: {
    readonly name: string;
    readonly autoArchiveDuration?: number;
  }) => Promise<object>;
};

type MessageSender = {
  readonly send: (
    options: ReturnType<typeof messageOptions>,
  ) => Promise<DeliveryMessage>;
  readonly messages?: {
    readonly edit: (
      messageId: string,
      options: {
        readonly content: string;
        readonly allowedMentions: { parse: never[] };
        readonly components: [];
      },
    ) => Promise<DeliveryMessage>;
  };
};

export interface DiscordDeliveryClient {
  readonly users: {
    readonly createDM: (id: string) => Promise<MessageSender>;
  };
  readonly channels: {
    readonly fetch: (id: string) => Promise<
      | ({
          readonly guildId?: string;
          readonly type: ChannelType;
          readonly isTextBased: () => boolean;
          readonly isSendable: () => boolean;
        } & Partial<MessageSender>)
      | null
    >;
  };
}

export interface DiscordDeliveryOptions {
  readonly stepTimeout?: Duration.Input;
}

export const makeDiscordDelivery = (
  publisher: EventPublisher,
  client: DiscordDeliveryClient,
  options?: DiscordDeliveryOptions,
) => {
  const stepTimeout = options?.stepTimeout ?? "10 seconds";

  const step = <A>(
    operation: Exclude<DeliveryOperation, "publish" | "resolve-channel">,
    execute: () => Promise<A>,
  ) =>
    Effect.tryPromise({
      try: execute,
      catch: (cause) => deliveryFailure(operation, cause),
    }).pipe(
      Effect.timeoutOrElse({
        duration: stepTimeout,
        orElse: () =>
          Effect.fail(
            deliveryFailure(
              operation,
              new Error(`Discord ${operation} timed out`),
              {
                errorCode:
                  operation === "send" ? "SEND_TIMEOUT" : "LOOKUP_TIMEOUT",
                retryable: operation !== "send",
              },
            ),
          ),
      }),
      withAdapterSpan(`DiscordDelivery_${operation}`, "discord-sdk"),
    );

  const publishDeliveryResult = (payload: DiscordNotificationDeliveryResult) =>
    publisher.publish(RoutingKey.NOTIFICATIONS_DELIVERY_RESULT, payload).pipe(
      Effect.timeout(stepTimeout),
      Effect.retry({ times: 2, schedule: Schedule.exponential("250 millis") }),
      Effect.mapError((error) => deliveryFailure("publish", error)),
      withAdapterSpan("DiscordDelivery_publishResult", "rabbitmq"),
    );

  const guildChannel = Effect.fnUntraced(function* (
    guildId: string | null,
    channelId: string,
  ) {
    const channel = yield* step("fetch-channel", () =>
      client.channels.fetch(channelId),
    );

    if (!channel) {
      return yield* deliveryFailure(
        "resolve-channel",
        new Error("Discord channel was not found"),
        { errorCode: "CHANNEL_NOT_FOUND", retryable: false },
      );
    }

    if (
      !guildId ||
      channel.guildId !== guildId ||
      channel.type === ChannelType.DM ||
      !channel.isTextBased() ||
      !channel.isSendable() ||
      !channel.send
    ) {
      return yield* deliveryFailure(
        "resolve-channel",
        new Error("Discord channel is not sendable for this organization"),
        { errorCode: "CHANNEL_NOT_SENDABLE", retryable: false },
      );
    }

    return { send: channel.send.bind(channel), messages: channel.messages };
  });

  const editNotification = (
    command: typeof DiscordNotificationEditCommandSchema.Type,
  ) =>
    Effect.gen(function* () {
      const { messages } = yield* guildChannel(
        command.guildId,
        command.channelId,
      );

      if (!messages)
        return yield* deliveryFailure(
          "resolve-channel",
          new Error("Cannot edit Discord message"),
          {
            errorCode: "MESSAGE_NOT_EDITABLE",
            retryable: false,
          },
        );

      yield* step("edit", () =>
        messages.edit(command.editMessageId, {
          content: truncateToDiscordLimit(command.content),
          components: [],
          allowedMentions: { parse: [] },
        }),
      );
    }).pipe(
      Effect.retry({
        times: 2,
        schedule: Schedule.exponential("500 millis"),
        while: (error) => error.retryable,
      }),
      Effect.catch((error) =>
        Effect.logError("Discord gathering edit failed", {
          operation: error.operation,
          errorCode: error.errorCode,
        }),
      ),
    );

  const deliver = Effect.fnUntraced(function* (
    command: DiscordNotificationSendCommand,
  ) {
    const { externalId, targetType } = command.target;
    const direct = targetType === NotificationTargetType.DM;

    const channel = direct
      ? yield* step("create-dm", () => client.users.createDM(externalId))
      : yield* guildChannel(command.guildId, externalId);

    const message = yield* step("send", () =>
      channel.send(messageOptions(command)),
    );

    const startThread = message.startThread?.bind(message);

    if (!direct && command.createThread && startThread) {
      const name = (command.threadName?.trim() || "Dyskusja").slice(0, 100);

      yield* step("thread", () =>
        startThread({ name, autoArchiveDuration: 1440 }),
      ).pipe(
        Effect.catch((error) =>
          Effect.logWarning("Discord notification thread creation failed", {
            errorCode: error.errorCode,
          }),
        ),
      );
    }

    return message;
  });

  const sendNotification = Effect.fn("DiscordDelivery_sendNotification", {
    attributes: { adapter: "discord-sdk", retryCount: 0 },
  })(function* (command: DiscordNotificationSendCommand) {
    const delivery = yield* Effect.result(deliver(command));

    if (Result.isSuccess(delivery)) {
      yield* publishDeliveryResult({
        attempt: command.attempt,
        notificationJobId: command.notificationJobId,
        success: true,
        retryable: false,
        providerMessageId: delivery.success.id,
        deliveredAt: new Date(yield* Clock.currentTimeMillis).toISOString(),
      });

      return;
    }

    yield* Effect.logError("Failed to send Discord notification").pipe(
      Effect.annotateLogs({
        notificationJobId: command.notificationJobId,
        targetType: command.target.targetType,
        operation: delivery.failure.operation,
        errorCode: delivery.failure.errorCode,
        retryable: delivery.failure.retryable,
      }),
    );
    yield* publishDeliveryResult({
      attempt: command.attempt,
      notificationJobId: command.notificationJobId,
      success: false,
      retryable: delivery.failure.retryable,
      errorCode: delivery.failure.errorCode,
      errorMessage: delivery.failure.reason,
      deliveredAt: new Date(yield* Clock.currentTimeMillis).toISOString(),
    });
  });

  return { sendNotification, editNotification };
};

export type DiscordDelivery = ReturnType<typeof makeDiscordDelivery>;
