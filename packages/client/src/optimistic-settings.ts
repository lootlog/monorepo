import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";

type PendingSettings<TData, TPatch> = {
  count: number;
  confirmed: TData | undefined;
  incomplete: boolean;
  failed: Map<string, TPatch>;
  savedKeys: Set<string>;
};

export const createOptimisticSettingsUpdate = <TData, TPatch>(
  getQueryKey: (patch: TPatch) => QueryKey,
  apply: (data: TData, patch: TPatch) => TData,
  options?: { key: (patch: TPatch) => string; partialResponse?: boolean },
) => {
  const pending = new WeakMap<Query<TData>, PendingSettings<TData, TPatch>>();

  return async (client: QueryClient, patch: TPatch) => {
    const queryKey = getQueryKey(patch);
    const cache = client.getQueryCache();
    const query = cache.build<TData>(client, { queryKey });
    const cancelled = query.cancel({ revert: true });
    const current = query.state.data;

    const batch = pending.get(query) ?? {
      count: 0,
      confirmed: current,
      incomplete:
        query.state.status !== "success" ||
        query.state.dataUpdatedAt === 0 ||
        query.state.isInvalidated,
      failed: new Map<string, TPatch>(),
      savedKeys: new Set<string>(),
    };

    batch.count++;
    pending.set(query, batch);

    if (current !== undefined)
      client.setQueryData<TData>(queryKey, apply(current, patch));

    await cancelled;

    return (saved: TData | undefined) => {
      const key = options?.key(patch) ?? "";

      if (saved !== undefined) {
        batch.confirmed = options?.partialResponse
          ? { ...batch.confirmed, ...saved }
          : saved;
        batch.failed.delete(key);
        batch.savedKeys.add(key);
      } else {
        batch.failed.set(key, patch);
        batch.savedKeys.delete(key);
      }

      batch.count--;

      if (batch.count > 0) return;
      pending.delete(query);

      if (cache.get<TData>(query.queryHash) !== query) return;

      const needsRefresh =
        options?.partialResponse && (batch.incomplete || batch.failed.size > 0);

      client.setQueryData<TData>(
        queryKey,
        batch.confirmed,
        needsRefresh ? { updatedAt: 0 } : undefined,
      );

      if (needsRefresh) void client.invalidateQueries({ queryKey });

      return {
        failed: [...batch.failed.values()],
        savedKeys: [...batch.savedKeys],
      };
    };
  };
};
