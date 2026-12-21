import {
  getGetEventHeroStatsQueryOptions,
  getListEventHeroTimersQueryOptions,
  getListEventMapsQueryOptions,
  getShowEventQueryOptions,
} from "@lootlog/client/main";
import type { QueryClient } from "@tanstack/react-query";
import { prefetchRouteQuery } from "@/lib/router/route-prefetch";

type EventRouteParams = {
  guildId: string;
  eventId: string;
};

export const prefetchEventDetailQueries = (
  queryClient: QueryClient,
  params: EventRouteParams,
  { heroStats, heroId }: { heroStats: boolean; heroId?: string },
) => {
  void prefetchRouteQuery(
    queryClient,
    getListEventMapsQueryOptions(params, heroId ? { heroId } : undefined),
  );

  if (heroStats) {
    void prefetchRouteQuery(
      queryClient,
      getGetEventHeroStatsQueryOptions(params),
    );
  }

  void prefetchRouteQuery(queryClient, getShowEventQueryOptions(params));
  void prefetchRouteQuery(
    queryClient,
    getListEventHeroTimersQueryOptions(params),
  );
};
