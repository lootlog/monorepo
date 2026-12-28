import { reconnectingBunRedisLayer } from "@lootlog/database/bun-redis";
import { RabbitMessaging } from "@lootlog/messaging";
import { ConfigProvider, Effect, Layer, Redacted } from "effect";
import { FetchHttpClient } from "effect/http";
import { createGatewayFetch, createGatewayWebSocket } from "#src/app";
import { Auth } from "#src/auth/auth-service";
import {
  GatewayConfig,
  loadGatewayConfiguration,
} from "#src/config/gateway-config";
import { Guilds } from "#src/guilds/guild-store";
import { makeGatewayHttpBoundary } from "#src/http-api/gateway-http";
import { Background } from "#src/platform/background-tasks";
import { gatewayQueueDefinitions } from "#src/rabbit/gateway-queues";
import { RabbitBridge } from "#src/rabbit/rabbit-bridge";
import { RealtimeLive } from "#src/realtime-live";
import { Ingress } from "#src/realtime/command-ingress";
import { Presence } from "#src/realtime/presence-store";
import { Hub } from "#src/realtime/realtime-hub";
import type { SessionData } from "#src/realtime/session";

export async function startHeroSearchGateway(
  amqpUri: string,
  rpcUrl: string,
  run: (gateway: { url: string }) => Promise<void>,
) {
  const origin = "http://localhost";

  const config = await Effect.runPromise(
    loadGatewayConfiguration.pipe(
      Effect.provide(
        ConfigProvider.layer(
          ConfigProvider.fromEnvRecord({
            PORT: "4000",
            API_RPC_URL: rpcUrl,
            AUTH_RPC_URL: "http://auth.invalid",
            RPC_TOKEN_GATEWAY_TO_API: process.env.RPC_TOKEN_GATEWAY_TO_API,
            RPC_TOKEN_GATEWAY_TO_AUTH: "unused",
            RPC_TOKEN_DISCORD_BOT_TO_GATEWAY: "unused",
            REDIS_HOST: process.env.REDIS_HOST,
            REDIS_PORT: process.env.REDIS_PORT,
            REDIS_USERNAME: process.env.REDIS_USERNAME,
            REDIS_PASSWORD: process.env.REDIS_PASSWORD,
            RABBITMQ_URI: amqpUri,
            ACTIVITY_EVENT_SIGNATURE_SECRET: "test-activity-signature",
            ALLOWED_WEB_ORIGINS: origin,
          }),
        ),
      ),
    ),
  );

  const services = RabbitBridge.layer.pipe(
    Layer.provideMerge(RealtimeLive),
    Layer.provide(
      RabbitMessaging.layer({
        uri: amqpUri,
        connectionName: "hero-search-gateway",
        queues: gatewayQueueDefinitions,
      }),
    ),
    Layer.provide(
      reconnectingBunRedisLayer({ url: Redacted.value(config.redis.url) }),
    ),
    Layer.provide(Layer.succeed(GatewayConfig, config)),
    Layer.provide(FetchHttpClient.layer),
  );

  await Effect.runPromise(
    Effect.gen(function* () {
      const application = {
        config,
        auth: yield* Auth,
        runPromise: (yield* Background).runPromise,
        hub: yield* Hub,
        ingress: yield* Ingress,
        presence: yield* Presence,
        guilds: yield* Guilds,
      };

      const boundary = yield* Effect.acquireRelease(
        Effect.sync(() => makeGatewayHttpBoundary(application)),
        (boundary) => Effect.promise(boundary.dispose),
      );

      const handle = createGatewayFetch(application, boundary.handler);

      const server = yield* Effect.acquireRelease(
        Effect.sync(() =>
          Bun.serve<SessionData>({
            hostname: "127.0.0.1",
            port: 0,
            fetch(request, server) {
              request.headers.set("origin", origin);
              request.headers.set("x-auth-user-id", "partner");
              request.headers.set("x-auth-discord-id", "discord-partner");

              return handle(request, server);
            },
            websocket: createGatewayWebSocket(application),
          }),
        ),
        (server) => Effect.promise(() => server.stop(true)),
      );

      yield* Effect.promise(() =>
        run({ url: `ws://127.0.0.1:${server.port}${config.websocketPath}` }),
      );
    }).pipe(
      Effect.provide(services),
      Effect.scoped,
      RabbitMessaging.supervised,
    ),
  );
}
