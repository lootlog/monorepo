import type { QueryClient, QueryKey } from "@tanstack/react-query";

export const upsertQueryRows = <Row>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  upsert: (rows: readonly Row[]) => readonly Row[],
): void => {
  const state = queryClient.getQueryState(queryKey);

  if (!state) return;
  const wasFetching = state.fetchStatus === "fetching";

  if (wasFetching) void queryClient.cancelQueries({ queryKey, exact: true });

  queryClient.setQueryData<readonly Row[]>(queryKey, (current) =>
    upsert(current ?? []),
  );

  if (wasFetching || state.data === undefined)
    void queryClient.invalidateQueries({ queryKey, exact: true });
};
