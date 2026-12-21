import {
  getListEventLootsQueryKey,
  listEventLoots,
} from "@lootlog/client/main";
import { useCursorInfiniteQuery } from "./use-cursor-infinite-query";

export const useEventLoots = (
  path: Parameters<typeof listEventLoots>[0],
  params: Parameters<typeof listEventLoots>[1],
  enabled: boolean,
) =>
  useCursorInfiniteQuery({
    enabled: enabled && !!path.guildId && !!path.eventId,
    queryKey: getListEventLootsQueryKey(path, params),
    fetchPage: (cursor, signal) =>
      listEventLoots(path, { ...params, cursor }, { signal }),
  });
