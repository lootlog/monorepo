import { invalidateActivityQueries } from "./invalidate-event-queries";
import { getQueryKeyPath } from "@/lib/query-key-path";
import type { Query, QueryClient } from "@tanstack/react-query";
import {
  getGetHeroRespawnConfigQueryKey,
  getListEventMapsQueryKey,
} from "@lootlog/client/main";
import {
  isEventHeroGapPath,
  refreshEventQueries,
} from "./invalidate-map-queries";

const getEventTimersPath = (guildId: string, eventId: string) =>
  `/guilds/${guildId}/events/${eventId}/timers`;

const getEventMapsPathPrefix = (guildId: string, eventId: string) =>
  `/guilds/${guildId}/events/${eventId}/maps/`;

const isEventRespawnRelatedQuery = (
  query: Query,
  guildId: string,
  eventId: string,
) => {
  const path = getQueryKeyPath(query.queryKey);

  if (path === undefined) {
    return false;
  }

  if (path === getEventTimersPath(guildId, eventId)) {
    return true;
  }

  if (path.startsWith(getEventMapsPathPrefix(guildId, eventId))) {
    return path.endsWith("/active-gap") || path.endsWith("/coverage-gaps");
  }

  return isEventHeroGapPath(path, guildId, eventId);
};

export function invalidateRespawnQueries(
  queryClient: QueryClient,
  guildId: string | undefined,
  eventId: string,
  heroId: string,
) {
  if (!guildId) {
    return;
  }

  void invalidateActivityQueries(queryClient, guildId, eventId);
  refreshEventQueries(queryClient, {
    queryKey: getGetHeroRespawnConfigQueryKey({
      guildId,
      eventId,
      heroId,
    }),
  });
  refreshEventQueries(queryClient, {
    predicate: (query) => isEventRespawnRelatedQuery(query, guildId, eventId),
  });
  refreshEventQueries(queryClient, {
    queryKey: getListEventMapsQueryKey({ guildId, eventId }),
  });
}
