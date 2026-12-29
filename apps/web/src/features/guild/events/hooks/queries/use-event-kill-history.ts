import {
  listEventKillHistory,
  getListEventKillHistoryQueryKey,
} from "@lootlog/client/main";
import { useCursorInfiniteQuery } from "./use-cursor-infinite-query";

interface UseEventKillHistoryOptions {
  guildId: string;
  eventId: string;
  heroId?: string;
  enabled?: boolean;
  limit?: number;
}

export const useEventKillHistory = ({
  guildId,
  eventId,
  heroId,
  limit = 20,
  enabled = true,
}: UseEventKillHistoryOptions) => {
  const baseParams: NonNullable<Parameters<typeof listEventKillHistory>[1]> = {
    limit,
  };

  if (heroId) baseParams.heroId = heroId;

  return useCursorInfiniteQuery({
    queryKey: getListEventKillHistoryQueryKey({ guildId, eventId }, baseParams),
    fetchPage: (cursor, signal) =>
      eventHistoryPage({ guildId, eventId }, { ...baseParams, cursor }, signal),
    enabled: enabled && !!guildId && !!eventId,
  });
};

export async function eventHistoryPage(
  params: Parameters<typeof listEventKillHistory>[0],
  query: Parameters<typeof listEventKillHistory>[1],
  signal: AbortSignal,
) {
  const response = await listEventKillHistory(params, query, { signal });

  if (response.kind !== "event")
    throw new Error("Unexpected kill history response");

  return response;
}
