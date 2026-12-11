import { PgClient, PgTypes } from "@effect/sql-pg";
import { refineCodecs } from "drizzle-orm/codecs";
import { effectPgCodecs } from "drizzle-orm/effect-postgres";
import { Context, Effect, Layer, Metric, Result, Schedule } from "effect";
import { Reactivity } from "effect/reactivity";
import { SqlClient } from "effect/sql";
import { ConnectionError, SqlError } from "effect/sql/SqlError";

const connectionCount = Metric.gauge("db.client.connection.count", {
  description: "PostgreSQL pool connections by state",
  attributes: { unit: "" },
});

const pendingRequests = Metric.gauge("db.client.connection.pending_requests", {
  description: "Checkouts waiting for a PostgreSQL pool connection",
  attributes: { unit: "" },
});

const connectionMax = Metric.gauge("db.client.connection.max", {
  description: "Configured maximum size of the PostgreSQL pool",
  attributes: { unit: "" },
});

const recordPoolStats = (client: PgClient.PgClient) =>
  Effect.gen(function* () {
    const stats = yield* client.poolStats;
    yield* Metric.update(
      Metric.withAttributes(connectionCount, {
        "db.client.connection.state": "idle",
      }),
      stats.idle,
    );
    yield* Metric.update(
      Metric.withAttributes(connectionCount, {
        "db.client.connection.state": "used",
      }),
      stats.used,
    );
    yield* Metric.update(pendingRequests, stats.pending);
    yield* Metric.update(connectionMax, stats.max);
  });

const utf8Encoder = new TextEncoder();

const utf8Decoder = new TextDecoder();

const enumLabelCodec: PgTypes.Codec<string> = {
  encode: (label) => Result.succeed(utf8Encoder.encode(label)),
  decode: (bytes) => Result.succeed(utf8Decoder.decode(bytes)),
};

export const postgresCodecs = refineCodecs(effectPgCodecs, {
  enum: { normalizeArray: undefined },
});

export const makePostgresLayer = (options: PgClient.PgPoolConfig) =>
  Layer.effectContext(
    Effect.gen(function* () {
      const types = PgTypes.makeRegistry();

      const client = yield* PgClient.make({
        keepAlive: "30 seconds",
        acquireTimeout: "10 seconds",
        ...options,
        types,
      });

      const enumTypes = yield* client<{
        readonly oid: number;
        readonly typarray: number;
      }>`SELECT oid::int4 AS oid, typarray::int4 AS typarray FROM pg_type WHERE typtype = 'e'`.pipe(
        Effect.timeoutOrElse({
          duration: options.connectTimeout ?? "5 seconds",
          orElse: () =>
            Effect.fail(
              new SqlError({
                reason: new ConnectionError({
                  cause: new Error("Connection timed out"),
                  message: "PostgreSQL connection timed out",
                  operation: "connect",
                }),
              }),
            ),
        }),
      );

      for (const { oid, typarray } of enumTypes) {
        types.register(oid, enumLabelCodec, { arrayOid: typarray });
      }

      yield* recordPoolStats(client).pipe(
        Effect.repeat(Schedule.spaced("10 seconds")),
        Effect.forkScoped,
      );

      return Context.make(PgClient.PgClient, client).pipe(
        Context.add(SqlClient.SqlClient, client),
      );
    }),
  ).pipe(Layer.provide(Reactivity.layer));
