import { afterEach, expect, it, mock, spyOn } from "bun:test";
import { GetObjectCommand, NoSuchKey, S3Client } from "@aws-sdk/client-s3";
import { Effect, Redacted, Schema } from "effect";
import { Redis } from "effect/persistence";
import {
  type BattleObjectCache,
  makeBattleObjectStorage,
} from "./battle-object-storage.js";

type PromiseCache = {
  [Method in keyof BattleObjectCache]: (
    ...args: Parameters<BattleObjectCache[Method]>
  ) => Promise<Effect.Success<ReturnType<BattleObjectCache[Method]>>>;
};

const fromPromise = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new Redis.RedisError({ cause }),
  });

const effectCache = (cache: PromiseCache): BattleObjectCache => ({
  del: (...keys) => fromPromise(() => cache.del(...keys)),
  zrem: (key, ...members) => fromPromise(() => cache.zrem(key, ...members)),
  get: (key) => fromPromise(() => cache.get(key)),
  set: (key, value, ttlSeconds) =>
    fromPromise(() => cache.set(key, value, ttlSeconds)),
  zadd: (key, score, member) =>
    fromPromise(() => cache.zadd(key, score, member)),
  zcard: (key) => fromPromise(() => cache.zcard(key)),
  zrange: (key, start, stop) =>
    fromPromise(() => cache.zrange(key, start, stop)),
  expire: (key, ttlSeconds) => fromPromise(() => cache.expire(key, ttlSeconds)),
  zremrangebyscore: (key, min, max) =>
    fromPromise(() => cache.zremrangebyscore(key, min, max)),
});

afterEach(() => mock.restore());

const createStorage = (overrides: Partial<PromiseCache> = {}) =>
  makeBattleObjectStorage(
    effectCache({
      del: async () => 1,
      zrem: async () => 1,
      get: async () => null,
      set: async () => {},
      zadd: async () => 1,
      zcard: async () => 0,
      zrange: async () => [],
      expire: async () => 1,
      zremrangebyscore: async () => 0,
      ...overrides,
    }),
    {
      region: "auto",
      endpoint: "https://r2.invalid",
      bucketName: "test",
      accessKeyId: Redacted.make("test"),
      secretAccessKey: Redacted.make("test"),
    },
  );

it("serves oversized UTF-8 objects from R2 without crowding small cached battles", async () => {
  const cached = new Map<string, string>();
  const reads: string[] = [];
  const touched: string[] = [];

  const payloads = new Map([
    ["battles/large.json", JSON.stringify({ log: "ą".repeat(150_000) })],
    ["battles/small.json", JSON.stringify({ log: "small battle" })],
  ]);

  spyOn(S3Client.prototype, "send").mockImplementation(async (command) => {
    if (!(command instanceof GetObjectCommand) || !command.input.Key)
      throw new Error("Unexpected command");
    reads.push(command.input.Key);
    const data = payloads.get(command.input.Key);

    if (!data) throw new Error("Missing object");

    return { Body: { transformToString: async () => data } };
  });

  const storage = createStorage({
    get: async (key) => cached.get(key) ?? null,
    set: async (key, value) => {
      cached.set(key, value);
    },
    expire: async (key) => {
      touched.push(key);

      return 1;
    },
  });

  const decode = Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Struct({ log: Schema.String })),
  );

  for (let attempt = 0; attempt < 2; attempt++) {
    expect(
      await Effect.runPromise(storage.getBattleData("large", decode)),
    ).toEqual({
      log: "ą".repeat(150_000),
    });
    expect(
      await Effect.runPromise(storage.getBattleData("small", decode)),
    ).toEqual({
      log: "small battle",
    });
  }

  expect(reads).toEqual([
    "battles/large.json",
    "battles/small.json",
    "battles/large.json",
  ]);
  expect(touched).toEqual(["battle:raw:small"]);
  expect([...cached.keys()]).toEqual(["battle:raw:small"]);
});

it("keeps durable raw battles readable while Redis is unavailable", async () => {
  spyOn(S3Client.prototype, "send").mockImplementation(async (command) => {
    if (!(command instanceof GetObjectCommand))
      throw new Error("Unexpected command");

    return {
      Body: {
        transformToString: async () =>
          JSON.stringify({ log: "durable battle" }),
      },
    };
  });

  const storage = createStorage({
    get: async () => {
      throw new Error("Redis unavailable");
    },
    set: async () => {
      throw new Error("Redis unavailable");
    },
  });

  const decode = Schema.decodeUnknownSync(
    Schema.fromJsonString(Schema.Struct({ log: Schema.String })),
  );

  expect(
    await Effect.runPromise(storage.getBattleData("durable", decode)),
  ).toEqual({
    log: "durable battle",
  });
});

it("reports a battle missing from the bucket as absent instead of failing", async () => {
  spyOn(S3Client.prototype, "send").mockImplementation(async () => {
    throw new NoSuchKey({ message: "Missing object", $metadata: {} });
  });

  expect(
    await Effect.runPromise(
      createStorage().getBattleData("missing", (value) => value),
    ),
  ).toBeNull();
});
