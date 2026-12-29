import { useQueries } from "@tanstack/react-query";
import {
  getGetHeroRunHistoryQueryOptions,
  getGetHeroRunsQueryOptions,
  getGetHeroSpotVisitsQueryOptions,
} from "@lootlog/client/main";
import { HERO_RUN_HISTORY_LIMIT } from "@lootlog/domain/hero-runs";
import { combineWorldQueries } from "@/hooks/api/combine-world-queries";
import { useGuildWorldScope } from "@/hooks/context/use-guild-world-scope";
import { heroRunEndTime } from "./hero-run-time";

const REQUEST_OPTIONS = { query: { staleTime: 15_000 } };

export const useGuildHeroRuns = () => {
  const scope = useGuildWorldScope();
  const guildId = scope.guildId ?? "";

  return useQueries({
    queries: (scope.worlds ?? []).map((world) =>
      getGetHeroRunsQueryOptions({ guildId }, { world }, REQUEST_OPTIONS),
    ),
    combine: (results) => {
      const { data, ...state } = combineWorldQueries(scope, results);

      return { ...state, data: data?.flat() };
    },
  });
};

export const useGuildHeroRunHistory = () => {
  const scope = useGuildWorldScope();
  const guildId = scope.guildId ?? "";

  return useQueries({
    queries: (scope.worlds ?? []).map((world) =>
      getGetHeroRunHistoryQueryOptions({ guildId }, { world }, REQUEST_OPTIONS),
    ),
    combine: (results) => {
      const { data, ...state } = combineWorldQueries(scope, results);

      return {
        ...state,
        data: data
          ?.flat()
          .sort(
            (left, right) =>
              Date.parse(heroRunEndTime(right)) -
                Date.parse(heroRunEndTime(left)) || right.id - left.id,
          )
          .slice(0, HERO_RUN_HISTORY_LIMIT),
      };
    },
  });
};

export const useGuildHeroSpotVisits = () => {
  const scope = useGuildWorldScope();
  const guildId = scope.guildId ?? "";

  return useQueries({
    queries: (scope.worlds ?? []).map((world) =>
      getGetHeroSpotVisitsQueryOptions(
        { guildId },
        { world },
        {
          query: {
            enabled: Boolean(guildId),
            refetchInterval: 60_000,
            staleTime: 0,
          },
        },
      ),
    ),
    combine: (results) => {
      const { data, ...state } = combineWorldQueries(scope, results);

      return {
        ...state,
        data: state.isError
          ? undefined
          : data
              ?.flat()
              .sort(
                (a, b) => Date.parse(b.visitedAt) - Date.parse(a.visitedAt),
              ),
      };
    },
  });
};
