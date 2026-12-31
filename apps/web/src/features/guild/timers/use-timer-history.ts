import { getTimerPathParams } from "@lootlog/client/timers";
import { useQueries } from "@tanstack/react-query";
import {
  getGetRecentTimerHistoryQueryOptions,
  getGetTimerHistoryQueryOptions,
  type TimerResponseDto,
} from "@lootlog/client/main";
import { useGuildWorldScope } from "@/hooks/context/use-guild-world-scope";

export const TIMER_HISTORY_LIMIT = 20;

export type TimerHistoryTarget =
  | { kind: "timer"; timer: TimerResponseDto }
  | { kind: "recent" };

const QUERY_OPTIONS = { staleTime: 15_000 };

export const useTimerHistory = (
  target: TimerHistoryTarget | null,
  open: boolean,
) => {
  const recent = target?.kind === "recent";
  const scope = useGuildWorldScope({ enabled: open && recent });
  const { guildId, worlds } = scope;
  const hasWorldsError = recent && scope.hasWorldsError;

  const queryGuildId = guildId ?? "";
  const enabled = open && Boolean(guildId);

  const queries =
    target?.kind === "timer"
      ? [
          getGetTimerHistoryQueryOptions(
            getTimerPathParams(queryGuildId, target.timer.timerKey),
            { world: target.timer.world, limit: TIMER_HISTORY_LIMIT },
            { query: { ...QUERY_OPTIONS, enabled } },
          ),
        ]
      : (worlds ?? []).map((world) =>
          getGetRecentTimerHistoryQueryOptions(
            { guildId: queryGuildId, world, limit: TIMER_HISTORY_LIMIT },
            { query: { ...QUERY_OPTIONS, enabled } },
          ),
        );

  return useQueries({
    queries,
    combine: (results) => ({
      history: results
        .flatMap((result) => result.data ?? [])
        .sort((first, second) => second.id - first.id)
        .slice(0, TIMER_HISTORY_LIMIT),
      isPending:
        (recent && worlds === undefined && !hasWorldsError) ||
        results.some((result) => result.isPending),
      isError: hasWorldsError || results.some((result) => result.isError),
      isFetching:
        (recent && scope.isFetchingWorlds) ||
        results.some((result) => result.isFetching),
      refetch: () =>
        Promise.all([
          ...(hasWorldsError ? [scope.refetchWorlds()] : []),
          ...results.map((result) => result.refetch()),
        ]),
    }),
  });
};
