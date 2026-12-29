import { RabbitMessaging } from "@lootlog/messaging";
import { Effect } from "effect";
import { createHeroSearchFixture, partner } from "./hero-search-fixtures.js";
import { caller } from "./http-boundary-fixtures.js";
import { brokerUri, startTestBroker } from "./rabbit-fixtures.js";

const gameSession = (teammate: boolean) => {
  const userId = teammate ? partner["x-auth-user-id"] : caller.userId;

  const now = new Date();
  const timestamps = { createdAt: now, updatedAt: now };

  return Response.json({
    user: {
      ...timestamps,
      id: userId,
      discordId: teammate ? partner["x-auth-discord-id"] : caller.discordId,
      name: teammate ? "Partner" : "Authorized member",
      email: userId + "@example.test",
      emailVerified: true,
    },
    session: {
      ...timestamps,
      id: "session-" + userId,
      userId,
      expiresAt: new Date(now.getTime() + 3600000),
    },
  });
};

const listen = (fetch: (request: Request) => Promise<Response> | Response) =>
  Effect.acquireRelease(
    Effect.sync(() => Bun.serve({ hostname: "127.0.0.1", port: 0, fetch })),
    (server) => Effect.promise(() => server.stop(true)),
  );

export async function startHeroSearchApi(
  run: (endpoints: {
    url: string;
    rpcUrl: string;
    amqpUri: string;
  }) => Promise<void>,
) {
  const broker = await startTestBroker();

  try {
    const amqpUri = brokerUri(broker);
    await Effect.runPromise(
      Effect.gen(function* () {
        const rabbit = yield* RabbitMessaging;

        const fixture = yield* Effect.acquireRelease(
          Effect.sync(() => createHeroSearchFixture(rabbit)),
          (fixture) => Effect.promise(fixture.close),
        );

        yield* Effect.promise(fixture.connect);
        yield* Effect.promise(fixture.reset);

        const api = yield* listen((request) => {
          const { pathname } = new URL(request.url);

          if (request.method === "GET" && pathname === "/idp/get-session")
            return gameSession(false);

          if (
            request.method === "GET" &&
            pathname === "/partner/idp/get-session"
          )
            return gameSession(true);

          return fixture.boundary.handler(request);
        });

        const rpc = yield* listen((request) =>
          fixture.rpcBoundary.handler(request),
        );

        yield* Effect.promise(() =>
          run({ url: api.url.origin, rpcUrl: rpc.url.origin, amqpUri }),
        );
      }).pipe(
        Effect.provide(
          RabbitMessaging.layer({
            uri: amqpUri,
            connectionName: "api-hero-search",
          }),
        ),
        Effect.scoped,
        RabbitMessaging.supervised,
      ),
    );
  } finally {
    await broker.stop();
  }
}
