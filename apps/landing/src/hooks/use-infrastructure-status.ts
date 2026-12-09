import { useQuery } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import {
  fetchInfrastructureStatus,
  resolveInfrastructureStatusOrigin,
} from "@lootlog/domain/infrastructure-status";

const STATUS_REFETCH_INTERVAL_MS = 60_000;

export function useInfrastructureStatus() {
  const isHydrated = useHydrated();

  return useQuery({
    queryKey: ["infrastructure-status"],
    queryFn: ({ signal }) =>
      fetchInfrastructureStatus({
        origin: resolveInfrastructureStatusOrigin(window.location.hostname),
        signal,
      }),
    enabled: isHydrated,
    staleTime: 20_000,
    refetchInterval: STATUS_REFETCH_INTERVAL_MS,
    retry: false,
  });
}
