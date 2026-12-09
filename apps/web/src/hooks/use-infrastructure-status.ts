import { useQuery } from "@tanstack/react-query";
import {
  fetchInfrastructureStatus,
  resolveInfrastructureStatusOrigin,
} from "@lootlog/domain/infrastructure-status";

const STATUS_REFETCH_INTERVAL_MS = 60_000;

export const useInfrastructureStatus = () =>
  useQuery({
    queryKey: ["infrastructure-status"],
    queryFn: ({ signal }) =>
      fetchInfrastructureStatus({
        origin: resolveInfrastructureStatusOrigin(window.location.hostname),
        signal,
      }),
    staleTime: 20_000,
    refetchInterval: STATUS_REFETCH_INTERVAL_MS,
    retry: false,
  });
