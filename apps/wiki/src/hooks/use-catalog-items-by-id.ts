import { useCatalogControllerGetItems } from "@lootlog/client/catalog";
import { useTestItems } from "@/hooks/use-test-items";
import { isTestItemId, WIKI_GAME_VERSION } from "@/lib/catalog-links";
import { testItemCatalogItem } from "@/lib/test-items";

export const useCatalogItemsById = (ids: ReadonlyArray<number>) => {
  const testItems = useTestItems();
  const catalogIds = ids.filter((id) => !isTestItemId(id));

  const { data, isError, isPlaceholderData } = useCatalogControllerGetItems(
    {
      ids: catalogIds,
      gameVersion: WIKI_GAME_VERSION,
      limit: catalogIds.length,
    },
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
