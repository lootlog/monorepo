import { RabbitMessaging } from "@lootlog/messaging";
import { Effect } from "effect";
import { createHeroSearchFixture } from "./hero-search-fixtures.js";
import { caller } from "./http-boundary-fixtures.js";
import { brokerUri, startTestBroker } from "./rabbit-fixtures.js";

const gameSession = () => {
  const now = new Date();
  const timestamps = { createdAt: now, updatedAt: now };

  return Response.json({
    user: {
      ...timestamps,
      id: caller.userId,
      discordId: caller.discordId,
      name: "Authorized member",
      email: "member@example.test",
      emailVerified: true,
    },
    session: {
      ...timestamps,
      id: "session",
      userId: caller.userId,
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

        const api = yield* listen((request) =>
          request.method === "GET" &&
          new URL(request.url).pathname === "/idp/get-session"
            ? gameSession()
            : fixture.boundary.handler(request),
        );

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
