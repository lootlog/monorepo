import { afterEach, beforeEach, expect, setSystemTime, test } from "bun:test";
import { Effect, Metric } from "effect";
import { PRESENCE_EXPIRY_MS } from "@lootlog/protocol/realtime";
import { GatewayMetrics } from "#src/realtime/gateway-metrics";
import { RealtimeHub } from "#src/realtime/realtime-hub";
import { useDragonfly } from "./dragonfly-fixtures.js";
import { makeConfiguration, makeSocket } from "./realtime-redis-fixtures.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const openStore = useDragonfly();

const SNAPSHOTS = "realtime:metrics:instances:v2";

test("gateway metrics deduplicate Discord accounts across characters and replicas and expire abandoned replicas", async () => {
  await using redis = await openStore(`metrics:${crypto.randomUUID()}`);
  const { store } = redis;
  const first = makeSocket("metrics-first").socket;
  const duplicate = makeSocket("metrics-duplicate").socket;
  Object.assign(duplicate, {
    data: {
      ...duplicate.data,
      discordId: first.data.discordId,
      userId: first.data.userId,
    },
  });
  const second = makeSocket("metrics-second").socket;
  const web = makeSocket("metrics-web").socket;
  const webSession = { ...web.data, platform: "web-app" as const };
  Object.assign(web, { data: webSession });
  let now = fixedNow.getTime();
  const firstHub = new RealtimeHub(makeConfiguration(), store);
  const secondHub = new RealtimeHub(makeConfiguration(), store);
  firstHub.register(first);
  firstHub.register(web);
  secondHub.register(duplicate);
  secondHub.register(second);
  const replicaA = new GatewayMetrics(store.command, firstHub, () => now);
  const replicaB = new GatewayMetrics(store.command, secondHub, () => now);
  await Effect.runPromise(replicaA.sample());
  expect(await Effect.runPromise(replicaB.sample())).toEqual({
    connections: 4,
    gameSessions: 3,
    uniquePlayers: 2,
  });
  firstHub.detach(first);
  expect(await Effect.runPromise(replicaA.sample())).toEqual({
    connections: 3,
    gameSessions: 2,
    uniquePlayers: 2,
  });
  await store.command.eval(
    `
      local value = cjson.decode(redis.call('HGET', KEYS[1], ARGV[1]))
      value.at = value.at - 30000
      redis.call('HSET', KEYS[1], ARGV[1], cjson.encode(value))
      return 1
    `,
    1,
    SNAPSHOTS,
    secondHub.instanceId,
  );
  expect(await Effect.runPromise(replicaA.sample())).toEqual({
    connections: 1,
    gameSessions: 0,
    uniquePlayers: 0,
  });
  expect(await Effect.runPromise(replicaB.sample())).toEqual({
    connections: 3,
    gameSessions: 2,
    uniquePlayers: 2,
  });
  now += PRESENCE_EXPIRY_MS;
  expect(await Effect.runPromise(replicaB.sample())).toEqual({
    connections: 3,
    gameSessions: 0,
    uniquePlayers: 0,
  });

  const observed = Metric.gauge("lootlog_gateway_cluster_observed_at_seconds", {
    attributes: { unit: "s" },
  });

  const lastSuccess = Effect.runSync(Metric.value(observed)).value;
  await store.command.del(SNAPSHOTS);
  await store.command.set(SNAPSHOTS, "invalid Redis type");
  now += 10_000;
  const result = await Effect.runPromiseExit(replicaB.sample());
  expect(result._tag).toBe("Failure");
  expect(Effect.runSync(Metric.value(observed)).value).toBe(lastSuccess);
  expect(
    Effect.runSync(
      Metric.value(
        Metric.gauge("lootlog_gateway_cluster_connections", {
          attributes: { unit: "" },
        }),
      ),
    ).value,
  ).toBe(3);
});
