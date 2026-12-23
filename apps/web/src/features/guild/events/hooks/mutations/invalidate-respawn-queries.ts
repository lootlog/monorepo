import type { QueryClient } from "@tanstack/react-query";
import {
  getGetHeroRespawnConfigQueryKey,
  getListEventHeroTimersQueryKey,
} from "@lootlog/client/main";
import { invalidateActivityQueries } from "./invalidate-event-queries";
import {
  invalidateMapQueries,
  refreshEventQueries,
} from "./invalidate-map-queries";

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
    queryKey: getGetHeroRespawnConfigQueryKey({ guildId, eventId, heroId }),
  });
  refreshEventQueries(queryClient, {
    queryKey: getListEventHeroTimersQueryKey({ guildId, eventId }),
  });
  invalidateMapQueries(queryClient, guildId, eventId);
}
