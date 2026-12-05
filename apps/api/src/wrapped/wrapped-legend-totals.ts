import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import { Effect, Schema } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { runLootStatsQuery } from "#src/loots/query/loot-stats-query";
import type { RedisService } from "#src/redis/redis.service";
import { wrappedYearRange } from "./user-wrapped.js";
import {
  buildLegendItemDropsQuery,
  buildLegendMapDropsQuery,
  buildLegendNpcDropsQuery,
  buildLegendsPerPlayerQuery,
  lootsOfYear,
} from "./wrapped-legends-query.js";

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

export const makeWrappedLegendTotals =
  (
    database: typeof ApiDatabase.Service,
    redis: Pick<RedisService, "getOrSetJson">,
  ) =>
  (year: number) => {
    const range = wrappedYearRange(year);

    return redis.getOrSetJson({
      key: `wrapped-legend-totals:v6:${year}`,
      codec: makeJsonCodec(LegendTotals),
      ttlSeconds: LEGEND_TOTALS_TTL_SECONDS,
      lockTtlSeconds: LEGEND_TOTALS_FILL_SECONDS,
      waitTimeoutMs: LEGEND_TOTALS_FILL_SECONDS * 1000,
      factory: Effect.all(
        {
          items: runLootStatsQuery(
            "wrapped.legend-item-drops",
            buildLegendItemDropsQuery(database, range),
          ),
          players: runLootStatsQuery(
            "wrapped.legends-per-player",
            buildLegendsPerPlayerQuery(database, {
              selected: lootsOfYear(range),
            }),
          ),
          npcs: runLootStatsQuery(
            "wrapped.legend-npc-drops",
            buildLegendNpcDropsQuery(database, range),
          ),
          maps: runLootStatsQuery(
            "wrapped.legend-map-drops",
            buildLegendMapDropsQuery(database, range),
          ),
        },
        { concurrency: "unbounded" },
      ),
      onError: (error) =>
        Effect.logWarning("Wrapped legend totals cache unavailable", error),
    });
  };

export type WrappedLegendTotals = ReturnType<typeof makeWrappedLegendTotals>;
