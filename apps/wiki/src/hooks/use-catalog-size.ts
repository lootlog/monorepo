import type { QueryClient } from "@tanstack/react-query";
import {
  getGetItemsQueryOptions,
  getGetNpcsQueryOptions,
  useGetItems,
  useGetNpcs,
} from "@lootlog/client/catalog";
import { WIKI_GAME_VERSION } from "@/lib/catalog-links";

const COUNT_ONLY = { gameVersion: WIKI_GAME_VERSION, limit: 1 } as const;

export const prefetchCatalogSize = (queryClient: QueryClient) => [
  queryClient.prefetchQuery(getGetItemsQueryOptions(COUNT_ONLY)),
  queryClient.prefetchQuery(getGetNpcsQueryOptions(COUNT_ONLY)),
];

export const useCatalogSize = () => {
  const items = useGetItems(COUNT_ONLY);
  const npcs = useGetNpcs(COUNT_ONLY);

  return items.data && npcs.data
    ? {
        items: items.data.estimatedTotalHits,
        npcs: npcs.data.estimatedTotalHits,
      }
    : undefined;
};
