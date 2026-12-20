import { getApiErrorStatus } from "@lootlog/client/transport";
import type { UseQueryResult } from "@tanstack/react-query";

export type ReplayRetry = {
  onRetry: () => void;
  isRetrying: boolean;
};

export const getReplayRetry = <TData, TError>(
  query: Pick<
    UseQueryResult<TData, TError>,
    "error" | "isFetching" | "refetch"
  >,
): ReplayRetry | undefined =>
  query.error && getApiErrorStatus(query.error) !== 404
    ? { onRetry: () => void query.refetch(), isRetrying: query.isFetching }
    : undefined;
