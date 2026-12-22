import { useQueries, useQueryClient } from "@tanstack/react-query";
import {
  getGetTimersQueryOptions,
  getTimers,
  type TimerResponseDto,
} from "@lootlog/client/main";
import { combineWorldQueries } from "@/hooks/api/combine-world-queries";
import { useGuildWorldScope } from "@/hooks/context/use-guild-world-scope";
import { keepOverdueTimers } from "./keep-overdue-timers";

export const useGuildTimers = (removeTimerAfterMs: number) => {
  const scope = useGuildWorldScope();
  const { guildId, worlds } = scope;

  const queryClient = useQueryClient();
  const queryGuildId = guildId ?? "";

  return useQueries({
    queries: (worlds ?? []).map((timersWorld) => {
      const params = { world: timersWorld };

      const options = getGetTimersQueryOptions(
        { guildId: queryGuildId },
        params,
        { query: { enabled: Boolean(guildId), staleTime: 15_000 } },
      );

      return {
        ...options,
        queryFn: async ({ signal }: { signal: AbortSignal }) =>
          keepOverdueTimers(
            await getTimers({ guildId: queryGuildId }, params, {
              signal,
            }),
            queryClient.getQueryData<TimerResponseDto[]>(options.queryKey),
            removeTimerAfterMs,
            Date.now(),
          ),
      };
    }),
    combine: (results) => {
      const { data, ...state } = combineWorldQueries(scope, results);

      return {
        ...state,
        timers: data?.flat(),
        fetchedAt: Math.min(
          ...results
            .filter((result) => result.data !== undefined)
            .map((result) => result.dataUpdatedAt),
        ),
      };
    },
  });
};
