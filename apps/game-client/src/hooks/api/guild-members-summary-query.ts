import type { UseQueryOptions } from "@tanstack/react-query";
import {
  getGetGuildMembersSummaryQueryOptions as getGeneratedGuildMembersSummaryQueryOptions,
  type GetGuildMembersSummaryQueryError,
  type GetGuildMembersSummaryQueryResult,
  useGetGuildMembersSummary,
  type GetGuildMembersSummaryPathParameters,
} from "@lootlog/client/main";

const GUILD_MEMBERS_SUMMARY_STALE_TIME = 5 * 60 * 1000;

const GUILD_MEMBERS_SUMMARY_GC_TIME = 30 * 60 * 1000;

type GuildMembersSummaryQuery<
  TData = GetGuildMembersSummaryQueryResult,
  TError = GetGuildMembersSummaryQueryError,
> = Omit<
  UseQueryOptions<GetGuildMembersSummaryQueryResult, TError, TData>,
  "queryFn" | "queryKey"
>;

type GuildMembersSummaryQueryOptions<
  TData = GetGuildMembersSummaryQueryResult,
  TError = GetGuildMembersSummaryQueryError,
> = {
  query?: GuildMembersSummaryQuery<TData, TError>;
  request?: RequestInit;
};

const withGuildMembersSummaryDefaults = <TData, TError>(
  options?: GuildMembersSummaryQueryOptions<TData, TError>,
) => ({
  ...options,
  query: {
    gcTime: GUILD_MEMBERS_SUMMARY_GC_TIME,
    staleTime: GUILD_MEMBERS_SUMMARY_STALE_TIME,
    ...options?.query,
  },
});

export const getGuildMembersSummaryQueryOptions = <
  TData = GetGuildMembersSummaryQueryResult,
  TError = GetGuildMembersSummaryQueryError,
>(
  pathParameters: GetGuildMembersSummaryPathParameters,
  options?: GuildMembersSummaryQueryOptions<TData, TError>,
) => {
  return getGeneratedGuildMembersSummaryQueryOptions(
    pathParameters,
    withGuildMembersSummaryDefaults(options),
  );
};

export const useGuildMembersSummary = <
  TData = GetGuildMembersSummaryQueryResult,
  TError = GetGuildMembersSummaryQueryError,
>(
  pathParameters: GetGuildMembersSummaryPathParameters,
  options?: GuildMembersSummaryQueryOptions<TData, TError>,
) => {
  return useGetGuildMembersSummary(
    pathParameters,
    withGuildMembersSummaryDefaults(options),
  );
};
