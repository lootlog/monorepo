import {
  promiseOperation,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import {
  consumeEvent,
  makeEventPublisher,
  RabbitMessaging,
} from "@lootlog/messaging";
import { serviceHttpServer } from "@lootlog/instrumentation/service";
import {
  consumerRoute,
  RabbitRoutingKey,
} from "@lootlog/protocol/rabbit/topology";
import { DiscordBotRpcGroup } from "@lootlog/rpc/discord-bot";
import { RpcUnavailableError } from "@lootlog/rpc/errors";
import { serviceRpcServer } from "@lootlog/rpc/server";
import {
  Client,
  IntentsBitField,
  GuildScheduledEventEntityType,
  GuildScheduledEventPrivacyLevel,
  Routes,
  type RESTPostAPIGuildScheduledEventJSONBody,
} from "discord.js";
import { Context, Effect, FiberSet, Layer, Redacted } from "effect";
import { FetchHttpClient, HttpServerResponse } from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { registerDiscordEventHandlers } from "#src/bot/bot-discord-events.handler";
import {
  makeDiscordDelivery,
  type DiscordDelivery,
} from "#src/bot/discord-delivery.service";
import {
  makeDiscordSync,
  type DiscordSync,
} from "#src/bot/discord-sync.service";
import {
  makeLiveBoards,
  type LiveBoards,
  type LiveBoardKind,
} from "#src/bot/live-boards.service";
import { LootlogClient } from "#src/commands/lootlog-client";
import { registerSlashCommands } from "#src/commands/slash-command-interactions";
import type { CommandServices } from "#src/commands/slash-command";
import { BotConfig } from "#src/config/bot-config";
import { DiscordBotApi } from "#src/http-api/discord-bot-api";

const notificationRoute = consumerRoute(
  "discord-bot-notifications-send",
  RabbitRoutingKey.NOTIFICATIONS_DISCORD_SEND,
  { failure: "requeue", prefetch: 10 },
);

const liveBoardTimerUpdateRoute = consumerRoute(
  "discord-bot-live-boards-timers-update",
  RabbitRoutingKey.GUILDS_TIMERS_UPDATE,
  { failure: "nack", prefetch: 20, singleActiveConsumer: true },
);

const liveBoardTimerDeleteRoute = consumerRoute(
  "discord-bot-live-boards-timers-delete",
  RabbitRoutingKey.GUILDS_TIMERS_DELETE,
  { failure: "nack", prefetch: 20, singleActiveConsumer: true },
);

const liveBoardReservationsRoute = consumerRoute(
  "discord-bot-live-boards-reservations",
  RabbitRoutingKey.GUILDS_RESERVATIONS_CHANGED_V2,
  { failure: "nack", prefetch: 20, singleActiveConsumer: true },
);

const liveBoardOpens = consumerRoute(
  "discord-bot-live-boards-event-open",
  RabbitRoutingKey.EVENT_RESPAWN_WINDOW_OPENED,
  { failure: "nack", prefetch: 20, singleActiveConsumer: true },
);

const liveBoardCloses = consumerRoute(
  "discord-bot-live-boards-event-close",
  RabbitRoutingKey.EVENT_RESPAWN_WINDOW_CLOSED,
  { failure: "nack", prefetch: 20, singleActiveConsumer: true },
);

const liveBoardPoints = consumerRoute(
  "discord-bot-live-boards-event-ranking",
  RabbitRoutingKey.EVENT_RANKING_UPDATE,
  { failure: "nack", prefetch: 20, singleActiveConsumer: true },
);

const liveBoardEventMapsRoute = consumerRoute(
  "discord-bot-live-boards-event-maps",
  RabbitRoutingKey.EVENT_MAP_STATUS_UPDATE,
  { failure: "nack", prefetch: 20, singleActiveConsumer: true },
);

interface BotServicesValue {
  readonly delivery: DiscordDelivery;
  readonly sync: Pick<DiscordSync, "refreshGuildChannels">;
  readonly rest: Pick<Client["rest"], "post">;
  readonly liveBoards: Pick<LiveBoards, "scheduleGuildRefresh">;
  readonly runInteraction: (
    effect: Effect.Effect<void, never, CommandServices>,
  ) => void;
}

export class BotServices extends Context.Service<
  BotServices,
  BotServicesValue
>()("@lootlog/discord-bot/BotServices") {
  static readonly layer = Layer.effect(
    BotServices,
    Effect.gen(function* () {
      const config = yield* BotConfig;
      const rabbit = yield* RabbitMessaging;

      const publisher = makeEventPublisher(rabbit);

      const client = yield* Effect.acquireRelease(
        Effect.sync(
          () =>
            new Client({
              intents: [IntentsBitField.Flags.Guilds],
              rest: { retries: 0 },
            }),
        ),
        (active) => Effect.promise(() => active.destroy()),
      );

      const delivery = makeDiscordDelivery(publisher, client);
      const sync = makeDiscordSync(publisher, client);
      const liveBoards = makeLiveBoards(client);
      const runEvent = yield* FiberSet.makeRuntime<never, void, never>();
      registerDiscordEventHandlers(client, sync, runEvent);

      const runInteraction = yield* FiberSet.makeRuntime<
        CommandServices,
        void,
        never
      >();

      registerSlashCommands(client, runInteraction, liveBoards);

      yield* promiseOperation("discord.client.login", () =>
        client.login(Redacted.value(config.discordBotToken)),
      );

      return BotServices.of({
        delivery,
        sync,
        rest: client.rest,
        liveBoards,
        runInteraction,
      });
    }),
  );
}

const BotHttpHandlers = HttpApiBuilder.group(
  DiscordBotApi,
  "health",
  (handlers) =>
    handlers.handle("DiscordBotHealth", () => Effect.succeed("OK" as const)),
);

export const BotHttpRoutes = HttpApiBuilder.layer(DiscordBotApi).pipe(
  Layer.provide(BotHttpHandlers),
);

export const BotRpcHandlers = DiscordBotRpcGroup.toLayer(
  Effect.gen(function* () {
    const services = yield* BotServices;

    return DiscordBotRpcGroup.of({
      refreshGuildChannels: ({ guildId }) =>
        services.sync.refreshGuildChannels(guildId).pipe(
          Effect.mapError(
            () =>
              new RpcUnavailableError({
                message: "Discord synchronization failed",
              }),
          ),
          withAdapterSpan("DiscordBotRefreshGuildChannels", "discord"),
        ),
      createGuildScheduledEvent: (input) =>
        Effect.tryPromise({
          try: (signal) =>
            services.rest.post(Routes.guildScheduledEvents(input.guildId), {
              signal,
              body: {
                name: input.name.slice(0, 100),
                description: input.description.slice(0, 1000),
                scheduled_start_time: input.startsAt,
                scheduled_end_time: input.endsAt,
                privacy_level: GuildScheduledEventPrivacyLevel.GuildOnly,
                entity_type: GuildScheduledEventEntityType.External,
                entity_metadata: { location: input.location.slice(0, 100) },
              } satisfies RESTPostAPIGuildScheduledEventJSONBody,
            }),
          catch: () =>
            new RpcUnavailableError({
              message: "Discord scheduled event creation failed",
            }),
        }).pipe(
          Effect.asVoid,
          withAdapterSpan("DiscordBotCreateGuildScheduledEvent", "discord"),
        ),
    });
  }),
);

const BotRpcServer = Layer.unwrap(
  Effect.map(BotConfig, ({ rpc }) =>
    serviceRpcServer({
      group: DiscordBotRpcGroup,
      handlers: BotRpcHandlers,
      callerTokens: rpc.callerTokens,
      port: rpc.port,
      spanPrefix: "discord-bot.rpc",
    }),
  ),
);

const BotConsumer = Layer.effectDiscard(
  Effect.gen(function* () {
    const rabbit = yield* RabbitMessaging;
    const services = yield* BotServices;

    const api = yield* LootlogClient;

    yield* consumeEvent(rabbit, notificationRoute, (command) => {
      if ("editMessageId" in command)
        return services.delivery.editNotification(command);

      return api
        .claimDiscordDelivery({
          jobId: command.notificationJobId,
          attempt: command.attempt,
        })
        .pipe(
          Effect.tapError(() => Effect.sleep("1 second")),
          Effect.flatMap((claimed) =>
            claimed ? services.delivery.sendNotification(command) : Effect.void,
          ),
        );
    });

    const refresh = (guildId: string, kind: LiveBoardKind) =>
      services.liveBoards.scheduleGuildRefresh(
        guildId,
        kind,
        services.runInteraction,
      );

    const refreshTimers = (
      event: { guildId: string } | { organizationId: string },
    ) =>
      Effect.sync(() =>
        refresh(
          "guildId" in event ? event.guildId : event.organizationId,
          "timers",
        ),
      );

    yield* consumeEvent(rabbit, liveBoardTimerUpdateRoute, refreshTimers);
    yield* consumeEvent(rabbit, liveBoardTimerDeleteRoute, refreshTimers);
    yield* consumeEvent(rabbit, liveBoardReservationsRoute, (event) =>
      Effect.sync(() => {
        for (const guildId of new Set([
          event.sourceGuildId,
          ...event.audienceGuildIds,
        ])) {
          refresh(guildId, "reservations");
        }
      }),
    );

    const refreshEvent = ({ guildId }: { guildId: string }) =>
      Effect.sync(() => {
        refresh(guildId, "event-alerts");
        refresh(guildId, "event-audit");
      });

    yield* consumeEvent(rabbit, liveBoardEventMapsRoute, (event) =>
      event.reason === "presence" ? Effect.void : refreshEvent(event),
    );
    yield* consumeEvent(rabbit, liveBoardOpens, refreshEvent);
    yield* consumeEvent(rabbit, liveBoardCloses, refreshEvent);
    yield* consumeEvent(rabbit, liveBoardPoints, refreshEvent);
  }),
);

const BotHttpServer = Layer.unwrap(
  Effect.map(BotConfig, ({ port }) =>
    serviceHttpServer({
      routes: BotHttpRoutes,
      port,
      middleware: (effect) =>
        Effect.catchCause(effect, () =>
          Effect.succeed(
            HttpServerResponse.jsonUnsafe(
              { message: "Internal server error" },
              { status: 500 },
            ),
          ),
        ),
    }),
  ),
);

const RabbitLive = Layer.unwrap(
  Effect.gen(function* () {
    const config = yield* BotConfig;

    return RabbitMessaging.layer({
      uri: Redacted.value(config.rabbitmqUri),
      connectionName: config.serviceName,
      queues: [
        ...notificationRoute.queues,
        ...liveBoardTimerUpdateRoute.queues,
        ...liveBoardTimerDeleteRoute.queues,
        ...liveBoardReservationsRoute.queues,
        ...liveBoardEventMapsRoute.queues,
        ...liveBoardOpens.queues,
        ...liveBoardCloses.queues,
        ...liveBoardPoints.queues,
      ],
    });
  }),
).pipe(Layer.provide(BotConfig.layer));

export const BotApplication = Layer.mergeAll(
  BotHttpServer,
  BotRpcServer,
  BotConsumer,
).pipe(
  Layer.provide(BotServices.layer),
  Layer.provide(LootlogClient.layer),
  Layer.provide(FetchHttpClient.layer),
  Layer.provide(RabbitLive),
  Layer.provide(BotConfig.layer),
);
