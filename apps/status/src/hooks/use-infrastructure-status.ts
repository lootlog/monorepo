import { useQuery } from "@tanstack/react-query";
import { fetchInfrastructureStatus } from "@lootlog/domain/infrastructure-status";

const STATUS_REFETCH_INTERVAL_MS = 60_000;

export function useInfrastructureStatus() {
  return useQuery({
    queryKey: ["infrastructure-status"],
    queryFn: ({ signal }) => fetchInfrastructureStatus({ signal }),
    staleTime: 20_000,
    refetchInterval: STATUS_REFETCH_INTERVAL_MS,
    retry: false,
  });
}
