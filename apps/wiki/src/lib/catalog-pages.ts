import {
  type GetItemsParams,
  type CatalogItemDto,
  getItems,
} from "@lootlog/client/catalog";

export const CATALOG_MAX_HITS = 1000;

const PAGE_SIZE = 96;

export const readCatalogItems = async (
  params: Omit<GetItemsParams, "limit" | "offset">,
  {
    signal,
    isEnough = () => false,
  }: {
    signal: AbortSignal;
    isEnough?: (items: readonly CatalogItemDto[]) => boolean;
  },
) => {
  const items: CatalogItemDto[] = [];
  let total = CATALOG_MAX_HITS;

  while (items.length < Math.min(total, CATALOG_MAX_HITS) && !isEnough(items)) {
    const page = await getItems(
      { ...params, limit: PAGE_SIZE, offset: items.length },
      { signal },
    );

    items.push(...page.hits);
    total = page.estimatedTotalHits;

    if (page.hits.length < PAGE_SIZE) break;
  }

  return items;
};
