import { Effect } from "effect";
import { runLootStatsQuery } from "#src/loots/query/loot-stats-query";
import {
  buildWrappedLegendsQuery,
  type LootSelection,
  type WrappedDatabase,
} from "./user-wrapped-query.js";
import { buildLegendItemNamesQuery } from "./wrapped-legends-query.js";
import {
  mainLegendLanguage,
  namedInLanguage,
  withCurrentOwnerNames,
} from "./wrapped-legends-stats.js";

export const readWrappedLegends = Effect.fnUntraced(function* (
  database: WrappedDatabase,
  selected: LootSelection,
) {
  const legends = withCurrentOwnerNames(
    yield* runLootStatsQuery(
      "wrapped.legends",
      buildWrappedLegendsQuery(database, selected),
    ),
  );

  const language = mainLegendLanguage(legends);

  const foreign = legends.filter((legend) => legend.itemLanguage !== language);

  if (!language || foreign.length === 0) return legends;

  const names = yield* runLootStatsQuery(
    "wrapped.legend-item-names",
    buildLegendItemNamesQuery(database, {
      itemIds: [...new Set(foreign.map((legend) => legend.itemId))],
      language,
    }),
  );

  return namedInLanguage(legends, language, names);
});
