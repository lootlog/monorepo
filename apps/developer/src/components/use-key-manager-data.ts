import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isApiKeyActive } from "@/lib/key-client";
import {
  apiKeysQueryOptions,
  keyLimitsQueryOptions,
  keyOrganizationsQueryOptions,
} from "@/lib/key-queries";

export type KeyRefreshState = "ready" | "loading" | "error";

const getRefreshState = (query: {
  isFetching: boolean;
  isError: boolean;
}): KeyRefreshState => {
  if (query.isFetching) return "loading";

  return query.isError ? "error" : "ready";
};

export function useKeyManagerData(userId: string) {
  const queryClient = useQueryClient();
  const keysQueryOptions = apiKeysQueryOptions(userId);
  const keysQuery = useQuery(keysQueryOptions);
  const organizationsQuery = useQuery(keyOrganizationsQueryOptions(userId));
  const limitsQuery = useQuery(keyLimitsQueryOptions(userId));

  const queries = [keysQuery, organizationsQuery, limitsQuery];
  const isLoaded = queries.every((query) => query.data !== undefined);

  const hasLoadFailed =
    !isLoaded &&
    queries.some((query) => query.isError) &&
    queries.every((query) => !query.isFetching);

  const keys = keysQuery.data ?? [];
  const observedAt = keysQuery.dataUpdatedAt;

  const activeKeys = keys.filter((key) =>
    isApiKeyActive(key, observedAt),
  ).length;

  const activeKeyLimit = limitsQuery.data?.apiKeys;

  return {
    isLoaded,
    hasLoadFailed,
    refreshState: getRefreshState(keysQuery),
    keys,
    observedAt,
    organizations: organizationsQuery.data ?? [],
    keyLimitReached:
      activeKeyLimit !== undefined && activeKeys >= activeKeyLimit,
    refresh: () =>
      queryClient.invalidateQueries({ queryKey: keysQueryOptions.queryKey }),
    retryFailed: () => {
      for (const query of queries) {
        if (query.isError) void query.refetch();
      }
    },
  };
}
