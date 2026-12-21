import { invalidateActivityQueries } from "./invalidate-event-queries";
import { getQueryKeyPath } from "@/lib/query-key-path";
import type { Query, QueryClient } from "@tanstack/react-query";
import {
  getGetEventHeroStatsQueryKey,
  getListPendingParticipationConfirmationsQueryKey,
  getShowEventQueryKey,
  getShowEventAnalyticsQueryKey,
} from "@lootlog/client/main";
import { invalidateRankingQueries } from "./invalidate-ranking-queries";

const getEventHeroesPathPrefix = (guildId: string, eventId: string) =>
  `/guilds/${guildId}/events/${eventId}/heroes/`;

const isEventKillQuery = (query: Query, guildId: string, eventId: string) => {
  const path = getQueryKeyPath(query.queryKey);

  if (path === undefined) {
    return false;
  }

  if (path === `/guilds/${guildId}/events/${eventId}/kill-history`) {
    return true;
  }

  return (
    path.startsWith(getEventHeroesPathPrefix(guildId, eventId)) &&
    path.includes("/kills/")
  );
};

export function invalidateKillQueries(
  queryClient: QueryClient,
  guildId: string,
  eventId: string,
) {
  queryClient.invalidateQueries({
    queryKey: getShowEventQueryKey({ guildId, eventId }),
  });
  queryClient.invalidateQueries({
    predicate: (query) => isEventKillQuery(query, guildId, eventId),
  });
  queryClient.invalidateQueries({
    queryKey: getGetEventHeroStatsQueryKey({
      guildId,
      eventId,
    }),
  });
  queryClient.invalidateQueries({
    queryKey: getListPendingParticipationConfirmationsQueryKey({
      guildId,
      eventId,
    }),
  });
  queryClient.invalidateQueries({
    queryKey: getShowEventAnalyticsQueryKey({ guildId, eventId }),
  });
  void invalidateActivityQueries(queryClient, guildId, eventId);
  invalidateRankingQueries(queryClient, guildId, eventId);
}
