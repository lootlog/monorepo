import { useQuery } from "@tanstack/react-query";
import { getListEventKillHistoryQueryKey } from "@lootlog/client/main";
import { eventHistoryPage } from "./use-event-kill-history";

interface UseRecentHeroKillsOptions {
  guildId: string;
  eventId: string;
  heroId?: string;
  limit?: number;
}

const EVENT_LIVE_QUERY_STALE_TIME_MS = 10_000;

export const useRecentHeroKills = ({
  guildId,
  eventId,
  heroId,
  limit = 5,
}: UseRecentHeroKillsOptions) => {
  const baseParams = { limit, heroId };

  return useQuery({
    queryKey: [
      ...getListEventKillHistoryQueryKey({ guildId, eventId }, baseParams),
      "preview",
    ],
    queryFn: ({ signal }) =>
      eventHistoryPage({ guildId, eventId }, baseParams, signal),
    select: (response) => response.items,
    enabled: !!guildId && !!eventId,
    placeholderData: undefined,
    staleTime: EVENT_LIVE_QUERY_STALE_TIME_MS,
  });
};
