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

const getHeroRunPaths = (guildIds: readonly string[]) => ({
  board: guildIds.map((guildId) => getGetHeroRunsQueryKey({ guildId })[0]),
  visits: guildIds.map(
    (guildId) => getGetHeroSpotVisitsQueryKey({ guildId })[0],
  ),
  finished: guildIds.flatMap((guildId) => [
    getGetHeroRunHistoryQueryKey({ guildId })[0],
    getGetHeroRunRankingQueryKey({ guildId })[0],
  ]),
});

export const writeHeroRunToCache = (
  queryClient: QueryClient,
  guildIds: readonly string[],
  run: HeroRunResponseDto,
) => {
  const paths = getHeroRunPaths(guildIds);

  upsertGuildRecord(queryClient, paths.board, run, upsertNewestHeroRun);

  if (run.endedAt === null) {
    for (const guildId of guildIds) {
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

export const heroRunQueries = (guildIds?: readonly string[]) => {
  const paths = guildIds && getHeroRunPaths(guildIds);

  return {
    predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
      isHeroRunPath(queryKey[0]) &&
      (!paths ||
        [...paths.board, ...paths.finished, ...paths.visits].some(
          (path) => path === queryKey[0],
        )),
  };
};
