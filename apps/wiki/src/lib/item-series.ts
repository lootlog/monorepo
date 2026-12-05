import type { CatalogControllerGetItemsParams } from "@lootlog/client/catalog";
import { WIKI_GAME_VERSION } from "@/lib/catalog-links";

const SERIES_NUMBER = /\s+[IVXLC]+$/;

const SERIES_LIMIT = 60;

const itemSeriesName = (name: string) =>
  name.replace(SERIES_NUMBER, "").trim().toLocaleLowerCase("pl");

export const itemSeriesQuery = (name: string) =>
  ({
    search: name.replace(SERIES_NUMBER, "").trim(),
    gameVersion: WIKI_GAME_VERSION,
    sort: "lvl:asc",
    limit: SERIES_LIMIT,
  }) satisfies CatalogControllerGetItemsParams;

export const otherItemVersions = <Item extends { id: number; name: string }>(
  item: Item,
  candidates: readonly Item[],
) =>
  candidates.filter(
    (candidate) =>
      candidate.id !== item.id &&
      itemSeriesName(candidate.name) === itemSeriesName(item.name),
  );
