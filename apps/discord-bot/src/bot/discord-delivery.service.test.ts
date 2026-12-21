import { describe, expect, mock, test } from "bun:test";
import {
  NotificationTargetType,
  type DiscordNotificationSendCommand,
} from "@lootlog/schema/notifications";
import {
  ChannelType,
  DiscordAPIError,
  HTTPError,
  RateLimitError,
} from "discord.js";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import { Effect, Fiber, Logger, Tracer, type Duration } from "effect";
import {
  makeDiscordDelivery,
  type DiscordDeliveryClient,
} from "./discord-delivery.service.js";
import { MessagingError, type EventPublisher } from "@lootlog/messaging";

const command = (
  targetType: NotificationTargetType,
): DiscordNotificationSendCommand => ({
  notificationJobId: "job-123",
  guildId: "guild-123",
  content: "**Boss alert**\nTanroth spawned",
  attempt: 1,
  target: {
    externalId:
      targetType === NotificationTargetType.DM ? "user-123" : "channel-123",
    targetType,
  },
});

const discordApiError = (code: number, status: number, message: string) =>
  new DiscordAPIError(
    { message, code },
    code,
    status,
    "POST",
    "https://discord.com/api/v10/channels/channel-123/messages",
    {},
  );

const rateLimitError = () =>
  new RateLimitError({
    timeToReset: 1000,
    limit: 5,
    method: "GET",
    hash: "hash",
    url: "https://discord.com/api/v10/channels/channel-123",
    route: "/channels/:id",
    majorParameter: "channel-123",
    global: false,
    retryAfter: 1000,
    sublimitTimeout: 0,
    scope: "user",
  });

const sendableChannel = (send: () => Promise<{ id: string }>) => ({
  guildId: "guild-123",
  type: ChannelType.GuildText,
  isTextBased: () => true,
  isSendable: () => true,
  send,
});

const deliverChannelMessage = async (
  client: DiscordDeliveryClient,
  options?: { stepTimeout?: Duration.Input },
) => {
  const published: unknown[] = [];

  const publish: EventPublisher["publish"] = (_routingKey, payload) =>
    Effect.sync(() => {
      published.push(payload);
    });

  const logs: unknown[] = [];

  await Effect.runPromise(
    makeDiscordDelivery({ publish }, client, {
      stepTimeout: options?.stepTimeout ?? "10 seconds",
    })
      .sendNotification(command(NotificationTargetType.CHANNEL))
      .pipe(
        Effect.provide(
          Logger.layer([
            Logger.formatStructured.pipe(
              Logger.map((entry) => logs.push(entry.annotations)),
            ),
          ]),
        ),
      ),
  );

  return {
    result: published[0],
    log: logs[0],
  };
};

describe("Discord delivery", () => {
  test("sends a DM and publishes the delivery result", async () => {
    const send = mock(async () => ({ id: "message-1" }));
    const publish = mock(() => Effect.void);

    const client = {
      users: {
        createDM: mock(async () => ({ send })),
      },
      channels: { fetch: mock() },
    } satisfies DiscordDeliveryClient;

    const spans: Tracer.Span[] = [];

    const tracer = Tracer.make({
      span(options) {
        const span = new Tracer.NativeSpan(options);
        spans.push(span);

        return span;
      },
    });

    await Effect.runPromise(
      makeDiscordDelivery({ publish }, client)
        .sendNotification(command(NotificationTargetType.DM))
        .pipe(Effect.withTracer(tracer)),
    );

    const deliveries = spans.filter(
      (span) => span.name === "DiscordDelivery_sendNotification",
    );

    expect(deliveries).toHaveLength(1);
    expect(deliveries[0]?.attributes.get("adapter")).toBe("discord-sdk");
    expect(deliveries[0]?.attributes.get("retryCount")).toBe(0);
    expect(send).toHaveBeenCalledWith({
      content: "**Boss alert**\nTanroth spawned",
      allowedMentions: undefined,
      nonce: expect.stringMatching(/^[0-9a-f]{25}$/),
      enforceNonce: true,
    });
    expect(publish).toHaveBeenCalledWith(
      RabbitRoutingKey.NOTIFICATIONS_DELIVERY_RESULT,
      expect.objectContaining({
        success: true,
        providerMessageId: "message-1",
      }),
    );
  });

  test("retries a lost result confirmation without posting the message twice", async () => {
    const send = mock(async () => ({ id: "sent" }));
    let publishes = 0;

    const delivery = makeDiscordDelivery(
      {
        publish: () =>
          Effect.suspend(() =>
            ++publishes === 1
              ? Effect.fail(
                  new MessagingError({
                    operation: "publish",
                    message: "offline",
                    cause: null,
                  }),
                )
              : Effect.void,
          ),
      },
      {
        users: { createDM: mock() },
        channels: { fetch: async () => sendableChannel(send) },
      },
    );

    await Effect.runPromise(
      delivery.sendNotification(command(NotificationTargetType.CHANNEL)),
    );
    expect(send).toHaveBeenCalledTimes(1);
    expect(publishes).toBe(2);
  });

  test("keeps allowed mentions for guild channels", async () => {
    const send = mock(async () => ({ id: "message-2" }));
    const publish = mock(() => Effect.void);

    const client = {
      users: { createDM: mock() },
      channels: {
        fetch: mock(async () => ({
          guildId: "guild-123",
          type: ChannelType.GuildText,
          isTextBased: () => true,
          isSendable: () => true,
          send,
        })),
      },
    } satisfies DiscordDeliveryClient;

    const input = {
      ...command(NotificationTargetType.CHANNEL),
      content: "<@&123> alert",
      allowedMentions: { roles: ["123"] },
    };

    await Effect.runPromise(
      makeDiscordDelivery({ publish }, client).sendNotification(input),
    );
    expect(send).toHaveBeenCalledWith({
      content: "<@&123> alert",
      allowedMentions: { roles: ["123"] },
      nonce: expect.stringMatching(/^[0-9a-f]{25}$/),
      enforceNonce: true,
    });
  });

  test("attaches the images the API drew and keeps the message's nonce", async () => {
    const send = mock(async () => ({ id: "message-3" }));

    const client = {
      users: { createDM: mock() },
      channels: {
        fetch: mock(async () => ({
          guildId: "guild-123",
          type: ChannelType.GuildText,
          isTextBased: () => true,
          isSendable: () => true,
          send,
        })),
      },
    } satisfies DiscordDeliveryClient;

    await Effect.runPromise(
      makeDiscordDelivery(
        { publish: () => Effect.void },
        client,
      ).sendNotification({
        ...command(NotificationTargetType.CHANNEL),
        files: [
          {
            name: "lootlog-kolo.png",
            contentType: "image/png",
            base64: Buffer.from("wheel").toString("base64"),
          },
        ],
      }),
    );

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        nonce: expect.stringMatching(/^[0-9a-f]{25}$/),
        enforceNonce: true,
        allowedMentions: { parse: [] },
        files: [{ attachment: Buffer.from("wheel"), name: "lootlog-kolo.png" }],
      }),
    );
  });

  test("publishes a non-retryable result for invalid channels", async () => {
    const publish = mock(() => Effect.void);

    const client = {
      users: { createDM: mock() },
      channels: {
        fetch: mock(async () => ({
          type: ChannelType.DM,
          isTextBased: () => true,
          isSendable: () => true,
        })),
      },
    } satisfies DiscordDeliveryClient;

    await Effect.runPromise(
      makeDiscordDelivery({ publish }, client).sendNotification(
        command(NotificationTargetType.CHANNEL),
      ),
    );
    expect(publish).toHaveBeenCalledWith(
      RabbitRoutingKey.NOTIFICATIONS_DELIVERY_RESULT,
      expect.objectContaining({
        success: false,
        retryable: false,
        errorMessage: "Discord channel is not sendable for this organization",
      }),
    );
  });

  test("never posts to another guild or substitutes a send for an edit", async () => {
    const send = mock(async () => ({ id: "unexpected" }));
    const publish = mock(() => Effect.void);
    const channel = { ...sendableChannel(send), guildId: "other" };

    const delivery = makeDiscordDelivery(
      { publish },
      {
        users: { createDM: mock() },
        channels: { fetch: async () => channel },
      },
    );

    const input = command(NotificationTargetType.CHANNEL);
    await Effect.runPromise(delivery.sendNotification(input));
    channel.guildId = "guild-123";
    await Effect.runPromise(
      delivery.editNotification({
        guildId: "guild-123",
        channelId: "channel-123",
        editMessageId: "original",
        content: "closed",
      }),
    );
    expect(send).not.toHaveBeenCalled();
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith(
      RabbitRoutingKey.NOTIFICATIONS_DELIVERY_RESULT,
      expect.objectContaining({
        errorCode: "CHANNEL_NOT_SENDABLE",
        retryable: false,
      }),
    );
  });

  test("closing a gathering clears its controls without pinging members", async () => {
    const edit = mock(async () => ({ id: "original" }));

    const delivery = makeDiscordDelivery(
      { publish: () => Effect.void },
      {
        users: { createDM: mock() },
        channels: {
          fetch: async () => ({
            ...sendableChannel(mock()),
            messages: { edit },
          }),
        },
      },
    );

    await Effect.runPromise(
      delivery.editNotification({
        guildId: "guild-123",
        channelId: "channel-123",
        editMessageId: "original",
        content: "@everyone",
      }),
    );
    expect(edit).toHaveBeenCalledWith("original", {
      content: "@everyone",
      components: [],
      allowedMentions: { parse: [] },
    });
  });

  test("reports a permanent send failure with the Discord code and failing step", async () => {
    const { result, log } = await deliverChannelMessage({
      users: { createDM: mock() },
      channels: {
        fetch: mock(async () =>
          sendableChannel(async () => {
            throw discordApiError(50013, 403, "Missing Permissions");
          }),
        ),
      },
    });

    expect(result).toEqual(
      expect.objectContaining({
        success: false,
        retryable: false,
        errorCode: "50013",
        errorMessage: "Missing Permissions",
      }),
    );
    expect(log).toEqual(
      expect.objectContaining({
        operation: "send",
        errorCode: "50013",
        retryable: false,
      }),
    );
    expect(JSON.stringify(log)).not.toContain("channel-123");
    expect(JSON.stringify(log)).not.toContain("Tanroth");
  });

  test("marks rate limits and Discord outages on lookup as retryable", async () => {
    const rateLimited = await deliverChannelMessage({
      users: { createDM: mock() },
      channels: {
        fetch: mock(async () => {
          throw rateLimitError();
        }),
      },
    });

    expect(rateLimited.result).toEqual(
      expect.objectContaining({ retryable: true, errorCode: "RATE_LIMITED" }),
    );
    expect(rateLimited.log).toEqual(
      expect.objectContaining({ operation: "fetch-channel", retryable: true }),
    );

    const outage = await deliverChannelMessage({
      users: { createDM: mock() },
      channels: {
        fetch: mock(async () => {
          throw new HTTPError(
            502,
            "Bad Gateway",
            "GET",
            "https://discord.com/api/v10/channels/channel-123",
            {},
          );
        }),
      },
    });

    expect(outage.result).toEqual(
      expect.objectContaining({ retryable: true, errorCode: "HTTP_502" }),
    );

    const serverError = await deliverChannelMessage({
      users: { createDM: mock() },
      channels: {
        fetch: mock(async () => {
          throw discordApiError(0, 500, "Internal Server Error");
        }),
      },
    });

    expect(serverError.result).toEqual(
      expect.objectContaining({ retryable: true, errorCode: "0" }),
    );
  });

  test("retries a send only when Discord certainly did not apply it", async () => {
    const ambiguous = await deliverChannelMessage({
      users: { createDM: mock() },
      channels: {
        fetch: mock(async () =>
          sendableChannel(async () => {
            throw discordApiError(0, 502, "Bad Gateway");
          }),
        ),
      },
    });

    expect(ambiguous.result).toEqual(
      expect.objectContaining({ retryable: false, errorCode: "0" }),
    );
    expect(ambiguous.log).toEqual(
      expect.objectContaining({ operation: "send", retryable: false }),
    );

    const rateLimited = await deliverChannelMessage({
      users: { createDM: mock() },
      channels: {
        fetch: mock(async () =>
          sendableChannel(async () => {
            throw rateLimitError();
          }),
        ),
      },
    });

    expect(rateLimited.result).toEqual(
      expect.objectContaining({ retryable: true, errorCode: "RATE_LIMITED" }),
    );
  });

  test("retries a timed out lookup but not a timed out send", async () => {
    const never = () => new Promise<never>(() => undefined);

    const lookupTimeout = await deliverChannelMessage(
      { users: { createDM: mock() }, channels: { fetch: mock(never) } },
      { stepTimeout: "20 millis" },
    );

    expect(lookupTimeout.result).toEqual(
      expect.objectContaining({ retryable: true, errorCode: "LOOKUP_TIMEOUT" }),
    );
    expect(lookupTimeout.log).toEqual(
      expect.objectContaining({ operation: "fetch-channel" }),
    );

    const sendTimeout = await deliverChannelMessage(
      {
        users: { createDM: mock() },
        channels: { fetch: mock(async () => sendableChannel(never)) },
      },
      { stepTimeout: "20 millis" },
    );

    expect(sendTimeout.result).toEqual(
      expect.objectContaining({ retryable: false, errorCode: "SEND_TIMEOUT" }),
    );
    expect(sendTimeout.log).toEqual(
      expect.objectContaining({ operation: "send" }),
    );
  });

  test("reports a missing channel separately from an unsendable one", async () => {
    const missing = await deliverChannelMessage({
      users: { createDM: mock() },
      channels: { fetch: mock(async () => null) },
    });

    expect(missing.result).toEqual(
      expect.objectContaining({
        retryable: false,
        errorCode: "CHANNEL_NOT_FOUND",
      }),
    );
    expect(missing.log).toEqual(
      expect.objectContaining({ operation: "resolve-channel" }),
    );
  });

  test("propagates interruption to an active Discord SDK mutation", async () => {
    const fetchPending = new Promise<never>(() => undefined);
    const fetching = Promise.withResolvers<void>();
    const publish = mock(() => Effect.void);

    const fetch = mock(() => {
      fetching.resolve();

      return fetchPending;
    });

    const client = {
      users: { createDM: mock() },
      channels: { fetch },
    } satisfies DiscordDeliveryClient;

    const fiber = Effect.runFork(
      makeDiscordDelivery({ publish }, client).sendNotification(
        command(NotificationTargetType.CHANNEL),
      ),
    );

    await fetching.promise;

    await Effect.runPromise(Fiber.interrupt(fiber));

    expect(publish).not.toHaveBeenCalled();
  });
});
