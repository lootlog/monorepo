import { getQueryKeyPath } from "@/lib/query-key-path";
import type { QueryClient, QueryFilters } from "@tanstack/react-query";
import {
  getEventsMonitoringControllerGetActiveGapForMapQueryKey,
  getEventsMonitoringControllerGetMapCoverageGapsQueryKey,
  getListEventMapsQueryKey,
} from "@lootlog/client/main";

export function refreshEventQueries(
  queryClient: QueryClient,
  filters: QueryFilters,
) {
  void queryClient.cancelQueries(filters);
  void queryClient.invalidateQueries(filters);
}

export const isEventHeroGapPath = (
  path: string,
  guildId: string,
  eventId: string,
) =>
  path.startsWith(`/guilds/${guildId}/events/${eventId}/heroes/`) &&
  (path.endsWith("/active-gaps") || path.endsWith("/coverage-gaps"));

export function invalidateMapQueries(
  queryClient: QueryClient,
  guildId: string,
  eventId: string,
  mapId: string,
) {
  invalidateEventMapListQuery(queryClient, guildId, eventId);

  return invalidateGapQueries(queryClient, guildId, eventId, mapId);
}

function invalidateEventMapListQuery(
  queryClient: QueryClient,
  guildId: string,
  eventId: string,
) {
  refreshEventQueries(queryClient, {
    queryKey: getListEventMapsQueryKey({ guildId, eventId }),
  });
}

export function invalidateGapQueries(
  queryClient: QueryClient,
  guildId: string,
  eventId: string,
  mapId: string,
) {
  refreshEventQueries(queryClient, {
    queryKey: getEventsMonitoringControllerGetActiveGapForMapQueryKey({
      guildId,
      eventId,
      mapId,
    }),
  });
  refreshEventQueries(queryClient, {
    queryKey: getEventsMonitoringControllerGetMapCoverageGapsQueryKey({
      guildId,
      eventId,
      mapId,
    }),
  });
  refreshEventQueries(queryClient, {
    predicate: (query) => {
      const path = getQueryKeyPath(query.queryKey);

      return path !== undefined && isEventHeroGapPath(path, guildId, eventId);
    },
  });
}
