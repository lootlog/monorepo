import { isHeroTimer } from "@lootlog/domain/hero-sightings";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { fetchTimers, type Timer } from "@/api/timers.api";
import { applyGameTimerAccess } from "@/lib/game-access-cache";
import { useRealtimeSnapshotReady } from "@/contexts/socket-context";

type UseTimersOptions = {
  world?: string;
  select?: (timers: Timer[]) => Timer[];
};

export const useTimers = ({ world, select }: UseTimersOptions) => {
  const queryClient = useQueryClient();
  const snapshotReady = useRealtimeSnapshotReady();

  return useQuery({
    queryKey: queryKeys.timers(world),
    select,
    enabled: !!world && snapshotReady,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) =>
      applyGameTimerAccess(queryClient, await fetchTimers(world, signal)),
  });
};

const selectHeroTimers = (timers: Timer[]) => timers.filter(isHeroTimer);

export const useLoadedHeroTimers = (
  world: string,
  subscribed = true,
): Timer[] | undefined =>
  useQuery<Timer[]>({
    queryKey: queryKeys.timers(world),
    queryFn: skipToken,
    select: selectHeroTimers,
    subscribed,
  }).data;
