import type { QueryClient } from "@tanstack/react-query";
import {
  getGetEventActivityReportQueryKey,
  getListEventWindowHistoryQueryKey,
  getListEventAuditQueryKey,
  getListEventMapsQueryKey,
  getListEventsQueryKey,
  getShowEventQueryKey,
  getShowEventAnalyticsQueryKey,
} from "@lootlog/client/main";

export function invalidateActivityQueries(
  queryClient: QueryClient,
  guildId: string,
  eventId: string,
) {
  const params = { guildId, eventId };

  return Promise.all(
    [
      getGetEventActivityReportQueryKey(params),
      getListEventWindowHistoryQueryKey(params),
      getListEventAuditQueryKey(params),
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

export function invalidateEventDetailQueries(
  queryClient: QueryClient,
  guildId: string,
  eventId: string,
) {
  void invalidateActivityQueries(queryClient, guildId, eventId);
  queryClient.invalidateQueries({
    queryKey: getShowEventQueryKey({ guildId, eventId }),
  });
  queryClient.invalidateQueries({
    queryKey: getListEventMapsQueryKey({ guildId, eventId }),
  });
  queryClient.invalidateQueries({
    queryKey: getShowEventAnalyticsQueryKey({ guildId, eventId }),
  });
  queryClient.invalidateQueries({
    queryKey: getListEventsQueryKey({ guildId }),
  });
}

export function invalidateEventMapStructureQueries(
  queryClient: QueryClient,
  guildId: string,
  eventId: string,
) {
  return Promise.all([
    invalidateActivityQueries(queryClient, guildId, eventId),
    queryClient.invalidateQueries({
      queryKey: getListEventMapsQueryKey({ guildId, eventId }),
    }),
    queryClient.invalidateQueries({
      queryKey: getShowEventAnalyticsQueryKey({ guildId, eventId }),
    }),
  ]);
}
