import { QueryClient, queryOptions } from "@tanstack/react-query";
import { apiKeysListApiKeys } from "@lootlog/client/auth";
import {
  getCurrentUserAccessibleGuilds,
  getUserLimits,
} from "@lootlog/client/main";

export const createKeyQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
    },
  });

export const apiKeysQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["api-keys", userId],
    queryFn: async ({ signal }) => (await apiKeysListApiKeys({ signal })).keys,
  });

export const keyGuildsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["key-guilds", userId],
    queryFn: ({ signal }) => getCurrentUserAccessibleGuilds({ signal }),
  });

export const keyLimitsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["key-limits", userId],
    queryFn: ({ signal }) => getUserLimits({ signal }),
  });
