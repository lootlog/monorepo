import { describe, expect, it } from "bun:test";
import { PgClient } from "@effect/sql-pg";
import { Reactivity } from "effect/reactivity";
import { SqlClient, SqlError } from "effect/sql";
import { Capability } from "@lootlog/schema/permissions";
import { Effect, Layer, Redacted, Queue } from "effect";
import { HttpRouter, HttpServer } from "effect/http";
import {
  ActivityNotFound,
  ActivityRepository,
  type ActivityRecord,
  type ActivityRepositoryValue,
} from "#src/activities/activity-repository";
import { RuntimeEnvironment } from "@lootlog/schema/runtime-environment";
import { ApiRpcGroup } from "@lootlog/rpc/api";
import { RpcUnavailableError } from "@lootlog/rpc/errors";
import { makeRpcTestHttpClient, testRpcUpstream } from "@lootlog/rpc/testing";
import { Redis } from "effect/persistence";
import { ActivityConfig } from "#src/config/activity-config";
import { OnlineRepository } from "#src/online/online-repository";
import { Permissions } from "#src/activities/activity-permissions";
import {
  ActivityReadiness,
  ActivityRoutes,
  type ActivityReadinessValue,
} from "./activity-http.js";

const activityRecord = (
  guildId: string,
  userId = "user",
  id = "activity",
): ActivityRecord => ({
  id,
  userId,
  guildId,
  discordId: "discord",
  type: "CONNECT_EVENT",
  source: "GAME",
  createdAt: new Date("2026-01-02T03:04:05.678Z"),
  details: undefined,
  actorSnapshot: undefined,
  actorSnapshotId: null,
  world: null,
  idempotencyKey: "idempotency",
});

const repository: ActivityRepositoryValue = {
  create: () => Effect.die("unused"),
  clearActiveSessionsForMember: () => Effect.void,
  findMany: (query) =>
    Effect.succeed({
      data: [activityRecord(query.guildId ?? "", query.userId)],
      hasMore: false,
    }),
  findOne: (id, guildId) =>
    id === "missing"
      ? Effect.fail(new ActivityNotFound({ id }))
      : Effect.succeed(activityRecord(guildId, "user", id)),
  deleteOne: () => Effect.succeed(1),
  memberStats: () => Effect.succeed([]),
  suggestActorNames: () => Effect.succeed(["Hero"]),
  suggestWorlds: () => Effect.succeed(["Tempest"]),
  suggestClanNames: () => Effect.succeed(["Clan"]),
};

const readiness: ActivityReadinessValue = {
  check: Effect.succeed({
    status: "ok",
    info: { database: { status: "up" } },
    error: null,
    details: { database: { status: "up" } },
  }),
};

const unusedOnlineRepository = Layer.succeed(OnlineRepository, {
  confirmEventPresence: () => Effect.die("Unexpected event lookup"),
  ingest: () =>
    Effect.die(new Error("Unexpected online ingest in activity route test")),
  find: () =>
    Effect.die(new Error("Unexpected online query in activity route test")),
  wrapped: () =>
    Effect.die(new Error("Unexpected online summary in activity route test")),
  prune: Effect.die(
    new Error("Unexpected online pruning in activity route test"),
  ),
});

const makeBoundary = (
  capabilities: Capability[],
  readinessLayer = Layer.succeed(ActivityReadiness, readiness),
) => {
  const routes = ActivityRoutes.pipe(
    Layer.provideMerge(Layer.succeed(ActivityRepository, repository)),
    Layer.provideMerge(readinessLayer),
    Layer.provideMerge(
      Layer.succeed(
        Permissions,
        Permissions.of({
          resolveGuildId: (id) => Effect.succeed(id === "vanity" ? "123" : id),
          getUserCapabilities: () => Effect.succeed(() => capabilities),
        }),
      ),
    ),
    Layer.provideMerge(unusedOnlineRepository),
    Layer.provide(HttpServer.layerServices),
  );

  const boundary = HttpRouter.toWebHandler(routes, { disableLogger: true });

  return {
    dispose: boundary.dispose,
    handler: boundary.handler,
  };
};

const headers = {
  authorization: "Bearer forwarded",
  "x-auth-discord-id": "discord",
  "x-auth-user-id": "user",
};

describe("Activity HttpApi contract", () => {
  it("requires the deployed forward-auth headers", async () => {
    const boundary = makeBoundary([Capability.ADMIN]);

    const response = await boundary.handler(
      new Request("https://activity/guilds/g/activity-logs", {
        headers: { authorization: "Bearer forwarded" },
      }),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ code: "AUTHENTICATION_REQUIRED" });
    await boundary.dispose();
  });

  it("answers a missing activity with the declared 404 body", async () => {
    const boundary = makeBoundary([Capability.ADMIN]);

    const response = await boundary.handler(
      new Request("https://activity/guilds/g/activity-logs/missing", {
        headers,
      }),
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      code: "NOT_FOUND",
      message: "Activity not found",
    });
    await boundary.dispose();
  });

  it.each([
    ["not-a-cursor"],
    [
      Buffer.from(
        JSON.stringify(["0000-01-01T00:00:00.000Z", "activity"]),
      ).toString("base64url"),
    ],
  ])(
    "rejects a cursor no page issued as a request error: %s",
    async (cursor) => {
      const boundary = makeBoundary([Capability.ADMIN]);

      const response = await boundary.handler(
        new Request(
          `https://activity/guilds/g/activity-logs?cursor=${cursor}`,
          { headers },
        ),
      );

      expect(response.status).toBe(400);
      await boundary.dispose();
    },
  );

  it("resolves vanity organizations before querying", async () => {
    const boundary = makeBoundary([Capability.ADMIN]);

    const response = await boundary.handler(
      new Request("https://activity/guilds/vanity/activity-logs", { headers }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: [
        {
          id: "activity",
          userId: "user",
          guildId: "123",
          discordId: "discord",
          type: "CONNECT_EVENT",
          source: "GAME",
          createdAt: "2026-01-02T03:04:05.678Z",
          world: null,
        },
      ],
      hasMore: false,
    });
    await boundary.dispose();
  });

  it("filters by user inside the resolved organization only", async () => {
    const admin = makeBoundary([Capability.ADMIN]);
    const member = makeBoundary([]);
    const url = "https://activity/guilds/vanity/activity-logs?userId=other";

    const filtered = await admin.handler(new Request(url, { headers }));
    const denied = await member.handler(new Request(url, { headers }));

    expect(await filtered.json()).toMatchObject({
      data: [{ guildId: "123", userId: "other" }],
      hasMore: false,
    });
    expect(denied.status).toBe(403);
    await admin.dispose();
    await member.dispose();
  });

  it("requires OWNER for deletion", async () => {
    const admin = makeBoundary([Capability.ADMIN]);
    const owner = makeBoundary([Capability.OWNER]);

    const forbidden = await admin.handler(
      new Request("https://activity/guilds/g/activity-logs/a", {
        method: "DELETE",
        headers,
      }),
    );

    const allowed = await owner.handler(
      new Request("https://activity/guilds/g/activity-logs/a", {
        method: "DELETE",
        headers,
      }),
    );

    expect(forbidden.status).toBe(403);
    expect(await forbidden.json()).toEqual({
      code: "FORBIDDEN",
      message: "Insufficient permissions",
    });
    expect(allowed.status).toBe(200);
    expect(await allowed.json()).toEqual({ count: 1 });
    await Promise.all([admin.dispose(), owner.dispose()]);
  });

  it("keeps suggestion response envelopes", async () => {
    const boundary = makeBoundary([Capability.ADMIN]);

    const response = await boundary.handler(
      new Request(
        "https://activity/guilds/g/activity-logs/actor-name-suggestions",
        { headers },
      ),
    );

    expect(await response.json()).toEqual({ suggestions: ["Hero"] });
    await boundary.dispose();
  });
});

it("returns 503 while permissions are unavailable and recovers without caching the failure", async () => {
  const cache = new Map<string, string>();

  const redis = Redis.Redis.of({
    send: <A>(command: string, ...args: ReadonlyArray<string | number>) =>
      Effect.sync(() => {
        if (command !== "GET" && command !== "SET" && command !== "PING") {
          throw new Error(`Unexpected Redis command: ${command}`);
        }

        if (command === "SET") cache.set(String(args[0]), String(args[1]));

        const reply =
          command === "GET" ? (cache.get(String(args[0])) ?? null) : "OK";

        // SAFETY: These cache scenarios request string | null for GET and ignore SET/PING replies; Redis's caller-selected A is erased at the fake transport boundary.
        return reply as A;
      }),
    subscribe: () => Queue.unbounded<Redis.RedisMessage, Redis.RedisError>(),
    reserve: Effect.die("unused"),
    eval:
      <
        Config extends {
          readonly params: ReadonlyArray<unknown>;
          readonly result: unknown;
        },
      >() =>
      (..._params: Config["params"]) =>
        Effect.die("unused"),
  });

  let unavailable = true;

  const config = ActivityConfig.of({
    environment: RuntimeEnvironment.LOCAL,
    port: 0,
    serviceName: "activity-test",
    serviceNamespace: "test",
    databaseUrl: Redacted.make("postgresql://unused"),
    rabbitmqUri: Redacted.make("amqp://unused"),
    redisUrl: Redacted.make("redis://configured"),
    apiRpc: testRpcUpstream,
    rpc: { port: 0, callerTokens: {} },
    signatureSecret: Redacted.make("a".repeat(32)),
  });

  const unused = () => Effect.die("unused");

  const apiRpcHandlers = ApiRpcGroup.toLayer({
    getGuildByIdOrVanityUrl: () =>
      Effect.succeed({ id: "g", name: "Guild", ownerId: "discord" }),
    getUserGuildPermissions: () => {
      if (unavailable) {
        return Effect.fail(new RpcUnavailableError({ message: "unavailable" }));
      }

      return Effect.succeed([
        { guild: { id: "g", ownerId: "discord" }, roles: [] },
      ]);
    },
    getMemberIdentity: unused,
    getUserLimits: unused,
    getUserAccessibleGuilds: unused,
    listGuildEvents: unused,
    getEventRanking: unused,
    getEventTimers: unused,
    getEventAnalytics: unused,
    listEventActions: unused,
    listGuildTimers: unused,
    getGuildKillStats: unused,
    getGuildTopKilledNpcs: unused,
    getNpcKillers: unused,
    listGuildLoots: unused,
    listGuildMembersSummary: unused,
    getGuildMemberLootSummary: unused,
    listUserReservations: unused,
    listGuildReservationSpots: unused,
    getGuildStatsCard: unused,
    listGuildBingoBoards: unused,
    getGuildBingoBoard: unused,
    listGuildDocs: unused,
    getGuildDoc: unused,
    listUserWatchedItems: unused,
    createUserWatchedItem: unused,
    deleteUserWatchedItem: unused,
    listGuildRoles: unused,
    listGuildNotificationTargets: unused,
    getGuildBingoBoardImage: unused,
    updateBingoTileProgress: unused,
    createGuildReservation: unused,
    deleteUserReservation: unused,
    resetGuildTimer: unused,
    deleteGuildTimer: unused,
    listEventMaps: unused,
    selfAssignEventMap: unused,
    selfUnassignEventMap: unused,
    getUserAbyssSummary: unused,
    getUserRecentBattles: unused,
    getUserOpponentRecords: unused,
    listLiveBoards: unused,
    claimDiscordDelivery: unused,
    claimLiveBoard: unused,
    finishLiveBoard: unused,
  });

  const permissions = Permissions.layer.pipe(
    Layer.provide(Layer.succeed(ActivityConfig, config)),
    Layer.provide(Layer.succeed(Redis.Redis, redis)),
    Layer.provide(
      makeRpcTestHttpClient(ApiRpcGroup, apiRpcHandlers, ["activity"]),
    ),
  );

  const boundary = HttpRouter.toWebHandler(
    ActivityRoutes.pipe(
      Layer.provideMerge(permissions),
      Layer.provideMerge(Layer.succeed(ActivityRepository, repository)),
      Layer.provideMerge(Layer.succeed(ActivityReadiness, readiness)),
      Layer.provideMerge(unusedOnlineRepository),
      Layer.provide(HttpServer.layerServices),
    ),
    { disableLogger: true },
  );

  const handler = boundary.handler;

  try {
    const response = await handler(
      new Request("https://activity/guilds/g/activity-logs", { headers }),
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      code: "SERVICE_UNAVAILABLE",
      message: "Service unavailable",
    });
    expect(cache.has("permissions:user:discord")).toBe(false);
    unavailable = false;

    const recovered = await handler(
      new Request("https://activity/guilds/g/activity-logs", { headers }),
    );

    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toMatchObject({
      data: [{ guildId: "g" }],
      hasMore: false,
    });
  } finally {
    await boundary.dispose();
  }
});

it("restricts API keys after canonical organization resolution and before writes", async () => {
  const boundary = makeBoundary([Capability.OWNER, Capability.ADMIN]);

  const access = {
    keyId: "key",
    organizationIds: ["123"],
    mode: "read",
    personalData: false,
    expiresAt: null,
  };

  const keyHeaders = {
    ...headers,
    "x-auth-api-key-access": JSON.stringify(access),
  };

  try {
    const allowed = await boundary.handler(
      new Request("https://activity/guilds/vanity/activity-logs", {
        headers: keyHeaders,
      }),
    );

    expect(allowed.status).toBe(200);
    expect(await allowed.json()).toMatchObject({ data: [{ guildId: "123" }] });

    const denied = await boundary.handler(
      new Request("https://activity/guilds/456/activity-logs", {
        headers: keyHeaders,
      }),
    );

    expect(denied.status).toBe(403);

    const write = await boundary.handler(
      new Request("https://activity/guilds/123/activity-logs/a", {
        method: "DELETE",
        headers: keyHeaders,
      }),
    );

    expect(write.status).toBe(403);

    const personal = await boundary.handler(
      new Request("https://activity/users/@me/activity/online", {
        headers: keyHeaders,
      }),
    );

    expect(personal.status).toBe(403);
  } finally {
    await boundary.dispose();
  }
});

const probeDatabaseLayer = (
  query: Effect.Effect<ReadonlyArray<unknown>, SqlError.SqlError>,
  connect: Effect.Effect<void, SqlError.SqlError> = Effect.void,
) =>
  Layer.effect(
    SqlClient.SqlClient,
    SqlClient.make({
      compiler: PgClient.makeCompiler(),
      driver: "pg",
      spanAttributes: [],
      acquirer: Effect.as(connect, {
        execute: () => query,
        executeRaw: () => Effect.die("Unexpected raw query"),
        executeStream: () => {
          throw new Error("Unexpected streaming query");
        },
        executeValues: () => Effect.die("Unexpected values query"),
        executeValuesUnprepared: () =>
          Effect.die("Unexpected unprepared query"),
        executeUnprepared: () => Effect.die("Unexpected unprepared query"),
      }),
    }),
  ).pipe(Layer.provide(Reactivity.layer));

const liveResponse = {
  status: "ok",
  info: { process: { status: "up" } },
  error: null,
  details: { process: { status: "up" } },
};

const readyResponse = {
  status: "ok",
  info: { database: { status: "up" } },
  error: null,
  details: { database: { status: "up" } },
};

const unreadyResponse = {
  status: "error",
  info: null,
  error: { database: { status: "down" } },
  details: { database: { status: "down" } },
};

it("keeps liveness healthy during a database outage and recovers readiness without a restart", async () => {
  let unavailable = true;
  let queries = 0;

  const database = probeDatabaseLayer(
    Effect.suspend(() => {
      queries++;

      return unavailable
        ? Effect.fail(
            new SqlError.SqlError({
              reason: new SqlError.ConnectionError({
                cause: new Error("Database unavailable"),
              }),
            }),
          )
        : Effect.succeed([{ value: 1 }]);
    }),
  );

  const boundary = makeBoundary(
    [],
    ActivityReadiness.layer.pipe(Layer.provide(database)),
  );

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const live = await boundary.handler(
        new Request("https://activity/healthz"),
      );

      expect(live.status).toBe(200);
      expect(await live.json()).toEqual(liveResponse);
    }

    expect(queries).toBe(0);

    const unready = await boundary.handler(
      new Request("https://activity/readyz"),
    );

    expect(unready.status).toBe(503);
    expect(await unready.json()).toEqual(unreadyResponse);

    unavailable = false;

    const ready = await boundary.handler(
      new Request("https://activity/readyz"),
    );

    expect(ready.status).toBe(200);
    expect(await ready.json()).toEqual(readyResponse);
  } finally {
    await boundary.dispose();
  }
});

for (const stalledOperation of ["connection", "query"] as const) {
  it.concurrent(`bounds a stalled database ${stalledOperation} without delaying liveness or retaining the pending probe`, async () => {
    let stalled = true;
    let pending = 0;
    const started = Promise.withResolvers<void>();

    const waitForDatabase = Effect.suspend(() => {
      if (!stalled) return Effect.void;
      pending++;
      started.resolve();

      return Effect.never.pipe(Effect.ensuring(Effect.sync(() => pending--)));
    });

    const database = probeDatabaseLayer(
      stalledOperation === "query"
        ? Effect.as(waitForDatabase, [{ value: 1 }])
        : Effect.succeed([{ value: 1 }]),
      stalledOperation === "connection" ? waitForDatabase : Effect.void,
    );

    const boundary = makeBoundary(
      [],
      ActivityReadiness.layer.pipe(Layer.provide(database)),
    );

    try {
      const unready = boundary.handler(new Request("https://activity/readyz"));
      await started.promise;

      const live = await boundary.handler(
        new Request("https://activity/healthz"),
      );

      expect(live.status).toBe(200);
      expect(await live.json()).toEqual(liveResponse);
      expect(pending).toBe(1);

      const response = await unready;
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual(unreadyResponse);
      expect(pending).toBe(0);

      stalled = false;

      const ready = await boundary.handler(
        new Request("https://activity/readyz"),
      );

      expect(ready.status).toBe(200);
      expect(await ready.json()).toEqual(readyResponse);
    } finally {
      await boundary.dispose();
    }
  });
}

it.concurrent("answers readiness before slow PostgreSQL cancellation and rejects overlapping probes until cleanup completes", async () => {
  const cleanupStarted = Promise.withResolvers<void>();
  const releaseCleanup = Promise.withResolvers<void>();
  const cleanupFinished = Promise.withResolvers<void>();
  let queries = 0;

  const database = probeDatabaseLayer(
    Effect.suspend(() => {
      queries++;

      if (queries > 1) return Effect.succeed([{ value: 1 }]);

      return Effect.never.pipe(
        Effect.ensuring(
          Effect.promise(() => {
            cleanupStarted.resolve();

            return releaseCleanup.promise;
          }).pipe(Effect.andThen(Effect.sync(() => cleanupFinished.resolve()))),
        ),
      );
    }),
  );

  const boundary = makeBoundary(
    [],
    ActivityReadiness.layer.pipe(Layer.provide(database)),
  );

  let cleanupReleased = false;

  const watchdog = setTimeout(() => {
    cleanupReleased = true;
    releaseCleanup.resolve();
  }, 4500);

  try {
    const unready = await boundary.handler(
      new Request("https://activity/readyz"),
    );

    expect(cleanupReleased).toBe(false);
    expect(unready.status).toBe(503);
    expect(await unready.json()).toEqual(unreadyResponse);
    await cleanupStarted.promise;

    const live = await boundary.handler(
      new Request("https://activity/healthz"),
    );

    const busy = await boundary.handler(new Request("https://activity/readyz"));

    expect(live.status).toBe(200);
    expect(await live.json()).toEqual(liveResponse);
    expect(busy.status).toBe(503);
    expect(await busy.json()).toEqual(unreadyResponse);
    expect(queries).toBe(1);

    releaseCleanup.resolve();
    await cleanupFinished.promise;

    const ready = await boundary.handler(
      new Request("https://activity/readyz"),
    );

    expect(ready.status).toBe(200);
    expect(await ready.json()).toEqual(readyResponse);
    expect(queries).toBe(2);
  } finally {
    clearTimeout(watchdog);
    releaseCleanup.resolve();
    await boundary.dispose();
  }
});
