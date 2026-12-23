import type { QueryClient, QueryFilters } from "@tanstack/react-query";
import {
  getListEventMapsQueryKey,
  getListEventMapVisitsQueryKey,
} from "@lootlog/client/main";

export function refreshEventQueries(
  queryClient: QueryClient,
  filters: QueryFilters,
) {
  void queryClient.cancelQueries(filters);
  void queryClient.invalidateQueries(filters);
}

export function invalidateMapQueries(
  queryClient: QueryClient,
  guildId: string,
  eventId: string,
) {
  refreshEventQueries(queryClient, {
    queryKey: getListEventMapsQueryKey({ guildId, eventId }),
  });
  invalidateMapVisitQueries(queryClient, guildId, eventId);
}

export function invalidateMapVisitQueries(
  queryClient: QueryClient,
  guildId: string,
  eventId: string,
) {
  refreshEventQueries(queryClient, {
    queryKey: getListEventMapVisitsQueryKey({ guildId, eventId }),
  });
}
