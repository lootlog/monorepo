import type { Timer } from "@/api/timers.api";
import { useTimers } from "@/hooks/api/use-timers";

const EMPTY_TIMERS: Timer[] = [];

export const useTimersLoadState = (
  world: Parameters<typeof useTimers>[0]["world"],
) => {
  const { data, error, isFetching, isPending, refetch } = useTimers({ world });
  const hasData = data !== undefined;

  return {
    timers: data ?? EMPTY_TIMERS,
    hasData,
    initialError: hasData ? null : error,
    initialLoading: isPending && !hasData,
    refreshError: Boolean(error) && hasData,
    refreshing: isFetching && hasData,
    retry: () => {
      void refetch();
    },
  };
};
