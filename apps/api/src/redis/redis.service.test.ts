import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import { describe, expect, it, vi } from "bun:test";
import {
  makeRedisService,
  type RedisCommandTransport,
} from "./redis.service.js";
import { Effect, Fiber, Schema } from "effect";
import { Redis } from "effect/persistence";
import { TestClock } from "effect/testing";

type RedisReply = string | number | null | ReadonlyArray<RedisReply>;

type RedisCommandMock = ReturnType<
  typeof vi.fn<(...args: string[]) => Promise<RedisReply>>
>;

type RedisClientMock = {
  scan: RedisCommandMock;
  del: RedisCommandMock;
  get: RedisCommandMock;
  set: RedisCommandMock;
  eval: RedisCommandMock;
  keys: RedisCommandMock;
};

const createRedisService = (client: RedisClientMock) => {
  const redis: RedisCommandTransport = {
    send: (command, ...args) =>
      Effect.tryPromise({
        catch: (cause) => new Redis.RedisError({ cause }),
        try: () => {
          const key = Schema.decodeUnknownSync(
            Schema.Literals(["scan", "del", "get", "set", "eval", "keys"]),
          )(command.toLowerCase());

          return client[key](...args);
        },
      }),
    eval:
      (script) =>
      (...parameters) =>
        Effect.tryPromise({
          catch: (cause) => new Redis.RedisError({ cause }),
          try: () =>
            client.eval(
              script.lua,
              String(script.numberOfKeys(...parameters)),
              ...Schema.decodeUnknownSync(Schema.Array(Schema.String))(
                parameters,
              ),
            ),
        }),
  };

  return makeRedisService(redis, { prefix: "lootlog" });
};

const redisCommandMock = (): RedisCommandMock =>
  vi.fn<(...args: string[]) => Promise<RedisReply>>();

const createRedisClient = (): RedisClientMock => ({
  scan: redisCommandMock(),
  del: redisCommandMock(),
  get: redisCommandMock(),
  set: redisCommandMock(),
  eval: redisCommandMock(),
  keys: redisCommandMock(),
});

const fromPromise = <A>(factory: () => Promise<A>) =>
  Effect.tryPromise({ try: factory, catch: (error) => error });

describe("RedisService", () => {
  const valueCodec = makeJsonCodec(Schema.Struct({ value: Schema.Finite }));
  const cachedCodec = makeJsonCodec(Schema.Struct({ cached: Schema.Boolean }));
  const freshCodec = makeJsonCodec(Schema.Struct({ fresh: Schema.Boolean }));
  it("deletes pattern matches with SCAN batches instead of KEYS", async () => {
    const client = createRedisClient();
    client.scan
      .mockResolvedValueOnce(["12", ["lootlog:timer:a", "lootlog:timer:b"]])
      .mockResolvedValueOnce(["0", ["lootlog:timer:c"]]);
    client.del.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
    const service = createRedisService(client);

    const deletedCount = await Effect.runPromise(
      service.deleteByPattern("timer:*"),
    );

    expect(deletedCount).toBe(3);
    expect(client.keys).not.toHaveBeenCalled();
    expect(client.scan).toHaveBeenNthCalledWith(
      1,
      "0",
      "MATCH",
      "lootlog:timer:*",
      "COUNT",
      "500",
    );
    expect(client.scan).toHaveBeenNthCalledWith(
      2,
      "12",
      "MATCH",
      "lootlog:timer:*",
      "COUNT",
      "500",
    );
    expect(client.del).toHaveBeenNthCalledWith(
      1,
      "lootlog:timer:a",
      "lootlog:timer:b",
    );
    expect(client.del).toHaveBeenNthCalledWith(2, "lootlog:timer:c");
  });

  it("scans past empty pages and preserves Redis key order and duplicates", async () => {
    const client = createRedisClient();
    client.scan
      .mockResolvedValueOnce(["12", ["lootlog:timer:a"]])
      .mockResolvedValueOnce(["24", []])
      .mockResolvedValueOnce(["0", ["lootlog:timer:a", "lootlog:timer:b"]]);
    const service = createRedisService(client);

    await expect(Effect.runPromise(service.scan("timer:*"))).resolves.toEqual([
      "timer:a",
      "timer:a",
      "timer:b",
    ]);
    expect(client.scan.mock.calls.map(([cursor]) => cursor)).toEqual([
      "0",
      "12",
      "24",
    ]);
  });

  it("finishes bounded deletions before scanning the next page", async () => {
    const client = createRedisClient();

    const remainingKeys = new Set([
      "lootlog:timer:a",
      "lootlog:timer:b",
      "lootlog:timer:c",
    ]);

    client.scan
      .mockResolvedValueOnce(["12", [...remainingKeys]])
      .mockImplementationOnce(async () => {
        expect(remainingKeys.size).toBe(0);

        return ["24", []];
      })
      .mockResolvedValueOnce(["0", ["lootlog:timer:d"]]);
    client.del.mockImplementation(async (...keys) => {
      await Promise.resolve();
      expect(keys.length).toBeLessThanOrEqual(2);

      for (const key of keys) remainingKeys.delete(key);

      return keys.length;
    });
    const service = createRedisService(client);

    await expect(
      Effect.runPromise(service.deleteByPattern("timer:*", 2)),
    ).resolves.toBe(4);
    expect(client.del.mock.calls).toEqual([
      ["lootlog:timer:a", "lootlog:timer:b"],
      ["lootlog:timer:c"],
      ["lootlog:timer:d"],
    ]);
  });

  it("stops scanning when deleting a page fails", async () => {
    const client = createRedisClient();
    client.scan.mockResolvedValueOnce(["12", ["lootlog:timer:a"]]);
    client.del.mockRejectedValueOnce(new Error("Redis disconnected"));
    const service = createRedisService(client);

    await expect(
      Effect.runPromise(service.deleteByPattern("timer:*")),
    ).rejects.toHaveProperty("cause.message", "Redis disconnected");
    expect(client.scan).toHaveBeenCalledTimes(1);
  });

  it.each(["member-read:organization", "user-lootlog-config:user"])(
    "invalidates %s with bounded work and no keyspace scan",
    async (scope) => {
      const client = createRedisClient();
      client.set.mockResolvedValue("OK");
      const service = createRedisService(client);
      await Effect.runPromise(service.invalidateScopes(scope));
      expect(client.set).toHaveBeenCalledTimes(1);
      expect(client.set).toHaveBeenCalledWith(
        `lootlog:cache-generation:v1:${scope}`,
        expect.any(String),
        "EX",
        "3600",
      );
      expect(client.scan).not.toHaveBeenCalled();
      expect(client.keys).not.toHaveBeenCalled();
      expect(client.del).not.toHaveBeenCalled();
    },
  );

  it("keeps prefix handling scoped to the beginning of scanned keys", async () => {
    const client = createRedisClient();
    client.scan.mockResolvedValueOnce([
      "0",
      ["lootlog:abc", "external:lootlog:abc"],
    ]);
    const service = createRedisService(client);

    await expect(Effect.runPromise(service.scan("*abc"))).resolves.toEqual([
      "abc",
      "external:lootlog:abc",
    ]);
  });

  it("removes malformed JSON cache values", async () => {
    const client = createRedisClient();
    client.get.mockResolvedValueOnce("{bad-json");
    client.del.mockResolvedValueOnce(1);
    const service = createRedisService(client);

    await expect(
      Effect.runPromise(service.getJson("cache:key", valueCodec)),
    ).resolves.toBeNull();

    expect(client.del).toHaveBeenCalledWith("lootlog:cache:key");
  });

  it("removes syntactically valid cache values that violate their schema", async () => {
    const client = createRedisClient();
    client.get.mockResolvedValueOnce(JSON.stringify({ value: "not-a-number" }));
    client.del.mockResolvedValueOnce(1);
    const service = createRedisService(client);

    await expect(
      Effect.runPromise(service.getJson("cache:key", valueCodec)),
    ).resolves.toBeNull();

    expect(client.del).toHaveBeenCalledWith("lootlog:cache:key");
  });

  it("waits for the in-flight writer before recomputing", async () => {
    const client = createRedisClient();
    client.get
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(JSON.stringify({ cached: true }));
    client.set.mockResolvedValueOnce(null);
    const service = createRedisService(client);

    const factory = vi
      .fn<() => Promise<{ cached: boolean }>>()
      .mockResolvedValue({ cached: false });

    const result = await Effect.runPromise(
      service.getOrSetJson({
        key: "cache:key",
        ttlSeconds: 60,
        factory: fromPromise(factory),
        codec: cachedCodec,
        waitIntervalMs: 0,
        waitTimeoutMs: 100,
      }),
    );

    expect(result).toEqual({ cached: true });
    expect(factory).not.toHaveBeenCalled();
  });

  it("falls back to factory when Redis cache operations fail", async () => {
    const client = createRedisClient();
    const cacheError = new Error("Redis unavailable");
    client.get.mockRejectedValueOnce(cacheError);
    const service = createRedisService(client);

    const factory = vi
      .fn<() => Promise<{ fresh: boolean }>>()
      .mockResolvedValue({ fresh: true });

    const onError = vi
      .fn<(cause: unknown) => Effect.Effect<void>>()
      .mockReturnValue(Effect.void);

    const result = await Effect.runPromise(
      service.getOrSetJson({
        key: "cache:key",
        ttlSeconds: 60,
        factory: fromPromise(factory),
        codec: freshCodec,
        onError,
      }),
    );

    expect(result).toEqual({ fresh: true });
    expect(factory).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ cause: cacheError }),
    );
  });

  it("does not start another expensive fill when the owner's wait budget expires", async () => {
    const client = createRedisClient();
    client.get.mockResolvedValue(null);
    client.set.mockResolvedValue(null);
    const service = createRedisService(client);
    const factory = vi.fn(async () => ({ value: 2 }));

    await expect(
      Effect.runPromise(
        service.getOrSetJson({
          key: "busy",
          ttlSeconds: 60,
          waitTimeoutMs: 5,
          waitIntervalMs: 1,
          codec: valueCodec,
          factory: fromPromise(factory),
        }),
      ),
    ).rejects.toThrow("Cache fill wait timed out");
    expect(factory).not.toHaveBeenCalled();
  });

  it("does not swallow factory errors in best-effort mode", async () => {
    const client = createRedisClient();
    client.get.mockResolvedValue(null);
    client.set.mockResolvedValueOnce("OK");
    client.eval.mockResolvedValueOnce(1);
    const service = createRedisService(client);
    const factoryError = new Error("Domain error");

    const factory = vi
      .fn<() => Promise<{ fresh: boolean }>>()
      .mockRejectedValue(factoryError);

    const onError = vi
      .fn<(cause: unknown) => Effect.Effect<void>>()
      .mockReturnValue(Effect.void);

    await expect(
      Effect.runPromise(
        service.getOrSetJson({
          key: "cache:key",
          ttlSeconds: 60,
          factory: fromPromise(factory),
          codec: freshCodec,
          onError,
        }),
      ),
    ).rejects.toThrow(factoryError);

    expect(factory).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it("does not take over a released lease after the waiting request's deadline", async () => {
    const client = createRedisClient();
    client.set.mockResolvedValueOnce(null).mockResolvedValue("OK");
    const service = createRedisService(client);
    const factory = vi.fn(async () => ({ value: 2 }));

    await expect(
      Effect.gen(function* () {
        const clock = yield* TestClock.testClockWith(Effect.succeed);
        client.get.mockResolvedValueOnce(null).mockImplementation(async () => {
          await Effect.runPromise(clock.adjust("10 millis"));

          return null;
        });

        const fill = yield* Effect.forkChild(
          service.getOrSetJson({
            key: "late-takeover",
            ttlSeconds: 60,
            codec: valueCodec,
            waitTimeoutMs: 5,
            waitIntervalMs: 1,
            factory: fromPromise(factory),
          }),
        );

        yield* TestClock.adjust("1 millis");

        return yield* Fiber.join(fill);
      }).pipe(Effect.provide(TestClock.layer()), Effect.runPromise),
    ).rejects.toThrow("Cache fill wait timed out");
    expect(factory).not.toHaveBeenCalled();
  });

  it("releases a lease acquired after the wait deadline without starting another fill", async () => {
    const client = createRedisClient();
    client.get.mockResolvedValue(null);
    client.eval.mockResolvedValue(1);
    const service = createRedisService(client);
    const factory = vi.fn(async () => ({ value: 2 }));

    await expect(
      Effect.gen(function* () {
        const clock = yield* TestClock.testClockWith(Effect.succeed);
        client.set.mockResolvedValueOnce(null).mockImplementation(async () => {
          await Effect.runPromise(clock.adjust("21 millis"));

          return "OK";
        });

        const fill = yield* Effect.forkChild(
          service.getOrSetJson({
            key: "delayed-acquisition",
            ttlSeconds: 60,
            codec: valueCodec,
            waitTimeoutMs: 20,
            waitIntervalMs: 1,
            factory: fromPromise(factory),
          }),
        );

        yield* TestClock.adjust("1 millis");

        return yield* Fiber.join(fill);
      }).pipe(Effect.provide(TestClock.layer()), Effect.runPromise),
    ).rejects.toThrow("Cache fill wait timed out");
    expect(factory).not.toHaveBeenCalled();
    expect(client.eval).toHaveBeenCalledWith(
      expect.stringContaining('redis.call("del", KEYS[1])'),
      "1",
      "lootlog:delayed-acquisition:single-flight",
      expect.any(String),
    );
  });

  it("returns the completed fill without repeating SQL when publication fails", async () => {
    const client = createRedisClient();
    client.get.mockResolvedValue(null);
    client.set.mockResolvedValue("OK");
    client.eval.mockRejectedValueOnce(new Error("Redis disconnected"));
    const service = createRedisService(client);
    const factory = vi.fn(async () => ({ value: 7 }));

    await expect(
      Effect.runPromise(
        service.getOrSetJson({
          key: "publication-failure",
          ttlSeconds: 60,
          codec: valueCodec,
          factory: fromPromise(factory),
        }),
      ),
    ).resolves.toEqual({ value: 7 });
    expect(factory).toHaveBeenCalledTimes(1);
  });
});
