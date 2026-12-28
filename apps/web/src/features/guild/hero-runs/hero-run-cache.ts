import type { QueryClient } from "@tanstack/react-query";
import {
  getGetHeroRunHistoryQueryKey,
  getGetHeroRunRankingQueryKey,
  getGetHeroRunsQueryKey,
  getGetHeroSpotVisitsQueryKey,
  type HeroRunResponseDto,
} from "@lootlog/client/main";
import { upsertNewestHeroRun } from "@lootlog/domain/hero-runs";
import { Schema } from "effect";
import { isWorldQuery, upsertGuildRecord } from "@/lib/guild-record-cache";

const getHeroRunPaths = (organizationIds: readonly string[]) => ({
  board: organizationIds.map(
    (guildId) => getGetHeroRunsQueryKey({ guildId })[0],
  ),
  visits: organizationIds.map(
    (guildId) => getGetHeroSpotVisitsQueryKey({ guildId })[0],
  ),
  finished: organizationIds.flatMap((guildId) => [
    getGetHeroRunHistoryQueryKey({ guildId })[0],
    getGetHeroRunRankingQueryKey({ guildId })[0],
  ]),
});

export const writeHeroRunToCache = (
  queryClient: QueryClient,
  organizationIds: readonly string[],
  run: HeroRunResponseDto,
) => {
  const paths = getHeroRunPaths(organizationIds);

  upsertGuildRecord(queryClient, paths.board, run, upsertNewestHeroRun);

  if (run.endedAt === null) {
    for (const guildId of organizationIds) {
      const queryKey = getGetHeroRunHistoryQueryKey(
        { guildId },
        { world: run.world },
      );

      const state = queryClient.getQueryState<HeroRunResponseDto[]>(queryKey);
      const history = state?.data;

      const reopened = history?.some(
        (item) => item.id === run.id && item.revision < run.revision,
      );

      if (!reopened && state?.fetchStatus !== "fetching") continue;
      const query = { queryKey, exact: true };

      if (state?.fetchStatus === "fetching")
        void queryClient.cancelQueries(query);

      if (reopened && history)
        queryClient.setQueryData(
          queryKey,
          history.filter((item) => item.id !== run.id),
        );

      void queryClient.invalidateQueries(query);
    }

    return;
  }

  void queryClient.invalidateQueries({
    predicate: (query) => isWorldQuery(query, paths.finished, run.world),
  });
};

const isHeroRunPath = Schema.is(
  Schema.String.check(
    Schema.isPattern(
      /^\/guilds\/[^/]+\/hero-runs(?:\/history|\/ranking|\/spot-visits)?$/,
    ),
  ),
);

export const heroRunQueries = (organizationIds?: readonly string[]) => {
  const paths = organizationIds && getHeroRunPaths(organizationIds);

  return {
    predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
      isHeroRunPath(queryKey[0]) &&
      (!paths ||
        [...paths.board, ...paths.finished, ...paths.visits].some(
          (path) => path === queryKey[0],
        )),
  };
};
