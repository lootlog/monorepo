import type { HeroRunResponseDto } from "@lootlog/client/main";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchHeroRuns } from "@/api/hero-runs.api";
import { useRealtimeSnapshotReady } from "@/contexts/socket-context";
import { applyGameTimerAccess } from "@/lib/game-access-cache";
import { queryKeys } from "@/lib/query-keys";

const EMPTY_RUNS: readonly HeroRunResponseDto[] = [];

export const useHeroRuns = (world: string | undefined, enabled: boolean) => {
  const queryClient = useQueryClient();
  const snapshotReady = useRealtimeSnapshotReady();

  const query = useQuery({
    queryKey: queryKeys.heroRuns(world ?? ""),
    enabled: enabled && !!world && snapshotReady,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) =>
      applyGameTimerAccess(
        queryClient,
        await fetchHeroRuns(world ?? "", signal),
      ),
  });

  return { query, runs: query.data ?? EMPTY_RUNS };
};
