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
import { Client, IntentsBitField } from "discord.js";
import { Context, Effect, FiberSet, Layer, Predicate, Redacted } from "effect";
import {
  FetchHttpClient,
  HttpRouter,
  HttpServer,
  HttpServerResponse,
} from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { registerDiscordEventHandlers } from "#src/bot/bot-discord-events.handler";
import {
  makeDiscordDelivery,
  type DiscordDelivery,
} from "#src/bot/discord-delivery.service";
import {
  makeDiscordScheduledEvents,
  type DiscordScheduledEvents,
} from "#src/bot/discord-scheduled-events.service";
import {
  makeDiscordSync,
  type DiscordSync,
} from "#src/bot/discord-sync.service";
import { makeLiveBoards, type LiveBoards } from "#src/bot/live-boards.service";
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

const liveBoardEventMapsRoute = consumerRoute(
  "discord-bot-live-boards-event-maps",
  RabbitRoutingKey.EVENT_MAP_STATUS_UPDATE,
  { failure: "nack", prefetch: 20, singleActiveConsumer: true },
);

export interface BotServicesValue {
  readonly client: Client;
  readonly delivery: DiscordDelivery;
  readonly sync: DiscordSync;
  readonly scheduledEvents: DiscordScheduledEvents;
  readonly liveBoards: LiveBoards;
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
        promiseOperation("discord.client.login", async () => {
          const active = new Client({
            intents: [IntentsBitField.Flags.Guilds],
          });

          await active.login(Redacted.value(config.discordBotToken));

          return active;
        }),
        (active) => Effect.promise(() => active.destroy()),
      );

      const delivery = makeDiscordDelivery(publisher, client);
      const sync = makeDiscordSync(publisher, client);
      const scheduledEvents = makeDiscordScheduledEvents(client);
      const liveBoards = makeLiveBoards(client);
      const runEvent = yield* FiberSet.makeRuntime<never, void, never>();
      registerDiscordEventHandlers(client, sync, runEvent);

      const runInteraction = yield* FiberSet.makeRuntime<
        CommandServices,
        void,
        never
      >();

      registerSlashCommands(client, runInteraction, liveBoards);

      return BotServices.of({
        client,
        delivery,
        sync,
        scheduledEvents,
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

const BotHttpRoutes = HttpApiBuilder.layer(DiscordBotApi).pipe(
  Layer.provide(BotHttpHandlers),
);

export const makeBotHttpBoundary = (services: BotServicesValue) => {
  const boundary = HttpRouter.toWebHandler(
    BotHttpRoutes.pipe(
      Layer.provideMerge(Layer.succeed(BotServices, services)),
      Layer.provide(HttpServer.layerServices),
    ),
    { disableLogger: true },
  );

  return {
    dispose: boundary.dispose,
    handler: boundary.handler,
  };
};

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
      syncGuildScheduledEvent: (input) =>
        services.scheduledEvents.syncGuildScheduledEvent(input).pipe(
          Effect.mapError(
            () =>
              new RpcUnavailableError({
                message: "Discord scheduled event synchronization failed",
              }),
          ),
          withAdapterSpan("DiscordBotSyncGuildScheduledEvent", "discord"),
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

    services.runInteraction(services.liveBoards.rehydrate);

    yield* consumeEvent(rabbit, notificationRoute, (command) =>
      services.delivery.sendNotification(command),
    );

    const refreshGuildIds = (
      kind: "timers" | "reservations" | "event",
      guildIds: ReadonlyArray<string>,
    ) =>
      Effect.sync(() => {
        for (const guildId of new Set(guildIds)) {
          services.liveBoards.scheduleGuildRefresh(
            guildId,
            kind,
            services.runInteraction,
          );
        }
      });

    const refreshFor = (
      kind: "timers" | "reservations" | "event",
      event: { readonly guildId?: unknown; readonly organizationId?: unknown },
    ) => {
      const guildId = Predicate.isString(event.guildId)
        ? event.guildId
        : Predicate.isString(event.organizationId)
          ? event.organizationId
          : null;

      return guildId ? refreshGuildIds(kind, [guildId]) : Effect.void;
    };

    yield* consumeEvent(rabbit, liveBoardTimerUpdateRoute, (event) =>
      refreshFor("timers", event),
    );
    yield* consumeEvent(rabbit, liveBoardTimerDeleteRoute, (event) =>
      refreshFor("timers", event),
    );
    yield* consumeEvent(rabbit, liveBoardReservationsRoute, (event) =>
      refreshGuildIds("reservations", [
        event.sourceGuildId,
        ...event.audienceGuildIds,
      ]),
    );
    yield* consumeEvent(rabbit, liveBoardEventMapsRoute, (event) =>
      refreshFor("event", event),
    );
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
