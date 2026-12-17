import { afterAll, beforeAll, expect, it } from "bun:test";
import type { Socket, TCPSocketListener } from "bun";
import { Effect, ManagedRuntime } from "effect";
import { Redis } from "effect/persistence";
import {
  GenericContainer,
  type StartedTestContainer,
  Wait,
} from "testcontainers";
import { reconnectingBunRedisLayer } from "../src/bun-redis.js";
import { waitFor } from "../src/wait-for.js";

interface ProxySocketData {
  upstream?: Socket<undefined>;
  pending: Array<Uint8Array>;
  openedSilent: boolean;
}

const startProxy = (upstreamHost: string, upstreamPort: number) => {
  let silent = false;
  const silentAttemptClosed = Promise.withResolvers<void>();

  const sockets = new Set<Socket<ProxySocketData>>();

  const listener: TCPSocketListener<ProxySocketData> =
    Bun.listen<ProxySocketData>({
      hostname: "127.0.0.1",
      port: 0,
      socket: {
        async open(socket) {
          socket.data = { pending: [], openedSilent: silent };

          sockets.add(socket);

          if (silent) return;

          const upstream = await Bun.connect({
            hostname: upstreamHost,
            port: upstreamPort,
            socket: {
              data: (_upstream, data) => void socket.write(data),
              close: () => void socket.end(),
              error: () => void socket.end(),
            },
          });

          socket.data.upstream = upstream;

          for (const data of socket.data.pending) upstream.write(data);
        },
        data(socket, data) {
          if (socket.data.upstream) socket.data.upstream.write(data);
          else if (!silent) socket.data.pending.push(new Uint8Array(data));
        },
        close(socket) {
          sockets.delete(socket);

          if (socket.data.openedSilent) silentAttemptClosed.resolve();

          socket.data.upstream?.end();
        },
      },
    });

  return {
    port: listener.port,
    silentAttemptClosed: silentAttemptClosed.promise,
    setSilent(value: boolean) {
      silent = value;

      for (const socket of sockets) {
        socket.data.upstream?.end();
        socket.end();
      }
    },
    stop: () => listener.stop(true),
  };
};

let redis: StartedTestContainer;

beforeAll(async () => {
  redis = await new GenericContainer("redis:7-alpine")
    .withExposedPorts(6379)
    .withWaitStrategy(Wait.forListeningPorts())
    .start();
}, 60_000);

afterAll(async () => {
  await redis?.stop();
});

it("serves commands again after a reconnect attempt times out", async () => {
  const proxy = startProxy(redis.getHost(), redis.getMappedPort(6379));

  const runtime = ManagedRuntime.make(
    reconnectingBunRedisLayer({
      url: `redis://127.0.0.1:${proxy.port}`,
      connectionTimeout: 300,
    }),
  );

  const ping = () =>
    runtime.runPromise(
      Effect.flatMap(Redis.Redis, (client) => client.send("PING")),
    );

  try {
    expect(await ping()).toBe("PONG");

    proxy.setSilent(true);
    await proxy.silentAttemptClosed;
    proxy.setSilent(false);

    await waitFor(async () => (await ping().catch(() => undefined)) === "PONG");

    expect(await ping()).toBe("PONG");
  } finally {
    await runtime.dispose();

    proxy.stop();
  }
}, 20_000);
