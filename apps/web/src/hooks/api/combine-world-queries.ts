import type { UseQueryResult } from "@tanstack/react-query";
import type { useGuildWorldScope } from "@/hooks/context/use-guild-world-scope";

export const combineWorldQueries = <Data>(
  {
    world,
    worlds,
    hasWorldsError,
    isFetchingWorlds,
    refetchWorlds,
  }: ReturnType<typeof useGuildWorldScope>,
  results: readonly UseQueryResult<Data, unknown>[],
) => {
  const loaded = results.flatMap(({ data }) =>
    data === undefined ? [] : [data],
  );

  return {
    world,
    data: worlds && loaded.length === results.length ? loaded : undefined,
    isPending:
      (!worlds && !hasWorldsError) ||
      results.some(({ isPending }) => isPending),
    isError: hasWorldsError || results.some(({ isError }) => isError),
    isFetching:
      isFetchingWorlds || results.some(({ isFetching }) => isFetching),
    refetch: () =>
      Promise.all([
        ...(hasWorldsError ? [refetchWorlds()] : []),
        ...results.map((result) => result.refetch()),
      ]),
  };
};
