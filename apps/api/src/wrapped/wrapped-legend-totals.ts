import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import { makeInFlight } from "@lootlog/instrumentation/in-flight";
import type { OperationError } from "@lootlog/instrumentation/operation";
import { Effect, Schema } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { runLootStatsQuery } from "#src/loots/query/loot-stats-query";
import type { RedisService } from "#src/redis/redis.service";
import { wrappedYearRange } from "./user-wrapped.js";
import { buildLegendTotalsQuery } from "./wrapped-legends-query.js";

const LEGEND_TOTALS_TTL_SECONDS = 24 * 60 * 60;

const LEGEND_TOTALS_FILL_SECONDS = 120;

const LegendTotals = Schema.Struct({
  items: Schema.Array(
    Schema.Struct({ itemId: Schema.Finite, drops: Schema.Finite }),
  ),
  players: Schema.Array(
    Schema.Struct({ legends: Schema.Finite, players: Schema.Finite }),
  ),
  npcs: Schema.Array(
    Schema.Struct({ name: Schema.String, drops: Schema.Finite }),
  ),
  maps: Schema.Array(
    Schema.Struct({ name: Schema.String, drops: Schema.Finite }),
  ),
});

export const NO_LEGEND_TOTALS: typeof LegendTotals.Type = {
  items: [],
  players: [],
  npcs: [],
  maps: [],
};

const codec = makeJsonCodec(LegendTotals);

const onError = (error: Error) =>
  Effect.logWarning("Wrapped legend totals cache unavailable", error);

export const makeWrappedLegendTotals = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "getJson" | "getOrSetJson">,
) => {
  const guildRequests = makeInFlight<
    typeof LegendTotals.Type,
    OperationError | Schema.SchemaError
  >();

  return (year: number, { includePlayers = true } = {}) => {
    const key = `wrapped-legend-totals:v6:${year}`;

    const factory = Effect.suspend(() =>
      runLootStatsQuery(
        "wrapped.legend-totals",
        buildLegendTotalsQuery(
          database,
          wrappedYearRange(year),
          includePlayers,
        ),
      ),
    ).pipe(
      Effect.flatMap(([row]) => Schema.decodeUnknownEffect(LegendTotals)(row)),
    );

    if (!includePlayers) {
      return guildRequests(
        key,
        redis.getJson(key, codec).pipe(
          Effect.matchEffect({
            onFailure: (error) => onError(error).pipe(Effect.andThen(factory)),
            onSuccess: (totals) => (totals ? Effect.succeed(totals) : factory),
          }),
        ),
      );
    }

    return redis.getOrSetJson({
      key,
      codec,
      ttlSeconds: LEGEND_TOTALS_TTL_SECONDS,
      lockTtlSeconds: LEGEND_TOTALS_FILL_SECONDS,
      waitTimeoutMs: LEGEND_TOTALS_FILL_SECONDS * 1000,
      factory,
      onError,
    });
  };
};

export type WrappedLegendTotals = ReturnType<typeof makeWrappedLegendTotals>;
