import {
  type CatalogControllerGetItemsParams,
  useCatalogControllerGetItems,
} from "@lootlog/client/catalog";
import { useTestItems } from "@/hooks/use-test-items";
import { isTestItemId, WIKI_GAME_VERSION } from "@/lib/catalog-links";
import { testItemCatalogItem } from "@/lib/test-items";

export const catalogItemsParams = (
  ids: ReadonlyArray<number>,
): CatalogControllerGetItemsParams & { ids: number[] } => {
  const catalogIds = ids.filter((id) => !isTestItemId(id));

  return {
    ids: catalogIds,
    gameVersion: WIKI_GAME_VERSION,
    limit: catalogIds.length,
  };
};

export const useCatalogItemsById = (ids: ReadonlyArray<number>) => {
  const testItems = useTestItems();
  const params = catalogItemsParams(ids);
  const catalogIds = params.ids;

  const { data, isError, isPlaceholderData } = useCatalogControllerGetItems(
    params,
    {
      query: {
        enabled: catalogIds.length > 0,
        placeholderData: (previous) => previous,
      },
    },
  );

  return {
    itemsById: new Map(
      [...(data?.hits ?? []), ...testItems.map(testItemCatalogItem)].map(
        (item) => [item.id, item],
      ),
    ),
    isError,
    isLoaded:
      catalogIds.length === 0 || (data !== undefined && !isPlaceholderData),
  };
};
