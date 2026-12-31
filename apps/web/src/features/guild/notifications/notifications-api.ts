import { prefetchRouteQuery } from "@/lib/router/route-prefetch";
import {
  getGetGuildJobsQueryOptions,
  getGetGuildRulesQueryOptions,
  getGetGuildTargetsQueryOptions,
  getGetGuildDiscordSyncStatusQueryOptions,
  getGetGuildJobsQueryKey,
  getGetGuildRulesQueryKey,
  getGetGuildTargetsQueryKey,
  invalidateGetAvailableGuildTargets,
  invalidateGetGuildJobs,
  invalidateGetGuildRules,
  invalidateGetGuildTargets,
  type GuildNotificationRulesResponseDto,
  type NotificationJobsResponseDto,
  type NotificationTargetResponseDto,
} from "@lootlog/client/main";
import type { QueryClient } from "@tanstack/react-query";

export const prefetchNotificationsOverview = (
  client: QueryClient,
  guildId: string,
  view: "rules" | "channels",
) => {
  void prefetchRouteQuery(client, getGetGuildTargetsQueryOptions({ guildId }));
  void prefetchRouteQuery(client, getGetGuildRulesQueryOptions({ guildId }));

  if (view === "rules")
    void prefetchRouteQuery(client, getGetGuildJobsQueryOptions({ guildId }));

  void prefetchRouteQuery(
    client,
    getGetGuildDiscordSyncStatusQueryOptions({ guildId }),
  );
};

export type GuildNotificationCacheSnapshot = {
  rules: GuildNotificationRulesResponseDto | undefined;
  targets: NotificationTargetResponseDto[] | undefined;
  jobs: NotificationJobsResponseDto | undefined;
};

const guildNotificationRulesCacheQueryKey = (guildId: string) =>
  getGetGuildRulesQueryKey({ guildId });

const guildNotificationTargetsCacheQueryKey = (guildId: string) =>
  getGetGuildTargetsQueryKey({ guildId });

const guildNotificationJobsCacheQueryKey = (guildId: string) =>
  getGetGuildJobsQueryKey({ guildId });

export const refetchGuildJobsWhilePending = (query: {
  state: { data?: NotificationJobsResponseDto };
}) => (query.state.data && query.state.data.pending.length > 0 ? 5000 : false);

const invalidateGuildNotificationQueries = async (
  queryClient: QueryClient,
  guildId: string,
) => {
  await Promise.all([
    invalidateGetGuildTargets(queryClient, {
      guildId,
    }),
    invalidateGetGuildRules(queryClient, {
      guildId,
    }),
    invalidateGetGuildJobs(queryClient, {
      guildId,
    }),
    invalidateGetAvailableGuildTargets(queryClient, {
      guildId,
    }),
  ]);
};

const cancelGuildNotificationQueries = async (
  queryClient: QueryClient,
  guildId: string,
) => {
  await Promise.all([
    queryClient.cancelQueries({
      queryKey: guildNotificationTargetsCacheQueryKey(guildId),
    }),
    queryClient.cancelQueries({
      queryKey: guildNotificationRulesCacheQueryKey(guildId),
    }),
    queryClient.cancelQueries({
      queryKey: guildNotificationJobsCacheQueryKey(guildId),
    }),
  ]);
};

const getGuildNotificationCacheSnapshot = (
  queryClient: QueryClient,
  guildId: string,
): GuildNotificationCacheSnapshot => ({
  rules: queryClient.getQueryData<GuildNotificationRulesResponseDto>(
    guildNotificationRulesCacheQueryKey(guildId),
  ),
  targets: queryClient.getQueryData<NotificationTargetResponseDto[]>(
    guildNotificationTargetsCacheQueryKey(guildId),
  ),
  jobs: queryClient.getQueryData<NotificationJobsResponseDto>(
    guildNotificationJobsCacheQueryKey(guildId),
  ),
});

const restoreGuildNotificationCacheSnapshot = (
  queryClient: QueryClient,
  guildId: string,
  snapshot: GuildNotificationCacheSnapshot | undefined,
) => {
  queryClient.setQueryData(
    guildNotificationRulesCacheQueryKey(guildId),
    snapshot?.rules,
  );
  queryClient.setQueryData(
    guildNotificationTargetsCacheQueryKey(guildId),
    snapshot?.targets,
  );
  queryClient.setQueryData(
    guildNotificationJobsCacheQueryKey(guildId),
    snapshot?.jobs,
  );
};

export const removeGuildNotificationRuleFromCache = (
  queryClient: QueryClient,
  guildId: string,
  ruleId: number,
) => {
  queryClient.setQueryData<GuildNotificationRulesResponseDto>(
    guildNotificationRulesCacheQueryKey(guildId),
    (currentRules) =>
      currentRules
        ? {
            ...currentRules,
            items: currentRules.items.filter((rule) => rule.id !== ruleId),
          }
        : currentRules,
  );

  queryClient.setQueryData<NotificationJobsResponseDto>(
    guildNotificationJobsCacheQueryKey(guildId),
    (currentJobs) =>
      currentJobs
        ? {
            ...currentJobs,
            pending: currentJobs.pending.filter(
              (job) => job.rule.id !== ruleId,
            ),
          }
        : currentJobs,
  );
};

export const removeGuildNotificationTargetFromCache = (
  queryClient: QueryClient,
  guildId: string,
  targetId: number,
) => {
  queryClient.setQueryData<NotificationTargetResponseDto[]>(
    guildNotificationTargetsCacheQueryKey(guildId),
    (currentTargets) =>
      currentTargets?.filter((target) => target.id !== targetId),
  );

  queryClient.setQueryData<GuildNotificationRulesResponseDto>(
    guildNotificationRulesCacheQueryKey(guildId),
    (currentRules) =>
      currentRules
        ? {
            ...currentRules,
            items: currentRules.items.map((rule) => ({
              ...rule,
              targets: rule.targets.filter(
                ({ target }) => target.id !== targetId,
              ),
            })),
          }
        : currentRules,
  );

  queryClient.setQueryData<NotificationJobsResponseDto>(
    guildNotificationJobsCacheQueryKey(guildId),
    (currentJobs) =>
      currentJobs
        ? {
            ...currentJobs,
            pending: currentJobs.pending.filter(
              (job) => job.target.id !== targetId,
            ),
          }
        : currentJobs,
  );
};

export const removeGuildNotificationJobFromCache = (
  queryClient: QueryClient,
  guildId: string,
  jobId: string,
) => {
  queryClient.setQueryData<NotificationJobsResponseDto>(
    guildNotificationJobsCacheQueryKey(guildId),
    (currentJobs) =>
      currentJobs
        ? {
            ...currentJobs,
            pending: currentJobs.pending.filter((job) => job.id !== jobId),
          }
        : currentJobs,
  );
};

export const getGuildNotificationMutationCallbacks = (
  queryClient: QueryClient,
  guildId: string | undefined,
) => ({
  onSuccess: async () => {
    if (guildId) await invalidateGuildNotificationQueries(queryClient, guildId);
  },
  onError: <TError, TVariables>(
    _error: TError,
    _variables: TVariables,
    previousNotifications: GuildNotificationCacheSnapshot | undefined,
  ) => {
    if (guildId)
      restoreGuildNotificationCacheSnapshot(
        queryClient,
        guildId,
        previousNotifications,
      );
  },
});

export const getOptimisticGuildNotificationRemovalCallbacks = <TPathParams>(
  queryClient: QueryClient,
  guildId: string | undefined,
  removeFromCache: (guildId: string, pathParams: TPathParams) => void,
) => ({
  onMutate: async ({ pathParams }: { pathParams: TPathParams }) => {
    if (!guildId) return undefined;

    await cancelGuildNotificationQueries(queryClient, guildId);

    const previousNotifications = getGuildNotificationCacheSnapshot(
      queryClient,
      guildId,
    );

    removeFromCache(guildId, pathParams);

    return previousNotifications;
  },
  ...getGuildNotificationMutationCallbacks(queryClient, guildId),
});
