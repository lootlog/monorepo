import type { QueryClient } from "@tanstack/react-query";
import { Option, Schema } from "effect";

const decodeWorldParameters = Schema.decodeUnknownOption(
  Schema.Struct({ world: Schema.String }),
);

export const isWorldQuery = (
  { queryKey }: { queryKey: readonly unknown[] },
  paths: readonly string[],
  world: string,
) =>
  paths.some((path) => path === queryKey[0]) &&
  Option.getOrUndefined(decodeWorldParameters(queryKey[1]))?.world === world;

export const upsertGuildRecord = <Record extends { readonly world: string }>(
  queryClient: QueryClient,
  paths: readonly string[],
  record: Record,
  upsert: (records: readonly Record[], next: Record) => readonly Record[],
) => {
  for (const [queryKey] of queryClient.getQueriesData<readonly Record[]>({
    predicate: (query) => isWorldQuery(query, paths, record.world),
  })) {
    const query = { queryKey, exact: true };
    const state = queryClient.getQueryState(queryKey);

    if (state?.data === undefined) continue;
    const isFetching = state.fetchStatus === "fetching";

    if (isFetching) void queryClient.cancelQueries(query);

    queryClient.setQueryData<readonly Record[]>(
      queryKey,
      (old) => old && upsert(old, record),
    );

    if (isFetching) void queryClient.invalidateQueries(query);
  }
};
