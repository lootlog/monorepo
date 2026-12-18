import { TEST_RPC_TOKEN } from "@lootlog/rpc/testing";
import { Effect } from "effect";
import setup from "./bun.e2e.global-setup.js";
import {
  authorizedGuildId,
  caller,
  // oxlint-disable-next-line anti-slop-effect/no-service-constructor-imports -- This benchmark uses the isolated HTTP test fixture.
  makeHttpBoundaryFixture,
} from "./http-boundary-fixtures.js";

const percentiles = (samples: number[]) => {
  samples.sort((a, b) => a - b);
  const at = (p: number) => samples[Math.ceil(samples.length * p) - 1] ?? null;

  return { p50: at(0.5), p95: at(0.95), p99: at(0.99) };
};

const measure = async (
  run: () => Promise<number>,
  concurrency: number,
  intervalMs = 0,
) => {
  const batch = () => Promise.all(Array.from({ length: concurrency }, run));

  for (let i = 0; i < 160; i += concurrency) await batch();

  const latency: number[] = [];
  const lag: number[] = [];
  const batches = (intervalMs ? 6400 : 1600) / concurrency;
  let tick = performance.now();

  const timer = setInterval(() => {
    const now = performance.now();
    lag.push(Math.max(0, now - tick - 5));
    tick = now;
  }, 5);

  const started = performance.now();
  const cpu = process.cpuUsage();

  try {
    for (let i = 0; i < batches; i++) {
      if (intervalMs) {
        const delay = started + intervalMs * i - performance.now();

        if (delay > 0) await Bun.sleep(delay);
      }

      latency.push(...(await batch()));
    }
  } finally {
    clearInterval(timer);
  }

  const elapsed = performance.now() - started;
  const used = process.cpuUsage(cpu);
  console.log(
    JSON.stringify({
      concurrency,
      intervalMs,
      requests: latency.length,
      requestsPerSecond: Math.round((latency.length * 1000) / elapsed),
      latencyMs: percentiles(latency),
      eventLoopDelayMs: percentiles(lag),
      cpuUsPerRequest: (used.user + used.system) / latency.length,
      rssBytes: process.memoryUsage().rss,
    }),
  );
};

const stop = await setup();

try {
  const fixture = makeHttpBoundaryFixture();

  try {
    await fixture.connect();
    await fixture.reset();
    await fixture.callRpc(TEST_RPC_TOKEN, (client) =>
      Effect.promise(async () => {
        const run = async () => {
          const started = performance.now();

          const result = await Effect.runPromise(
            client.getMemberIdentity({
              guildId: authorizedGuildId,
              discordId: caller.discordId,
            }),
          );

          if (result.userId !== caller.userId)
            throw new Error("Unexpected member identity");

          return performance.now() - started;
        };

        await measure(run, 1);
        await measure(run, 8);
        await measure(run, 8, 8);
      }),
    );
  } finally {
    await fixture.close();
  }
} finally {
  await stop();
}
