import { useGuildDiscordSync } from "@/hooks/api/use-guild-discord-sync";
import { useGuildId } from "@/hooks/context/use-guild-id";
import {
  useGetGuildJobs,
  useGetGuildRules,
  useGetGuildTargets,
  type NotificationJobsResponseDto,
} from "@lootlog/client/main";
import { groupBy, minBy } from "es-toolkit";
import { refetchGuildJobsWhilePending } from "./notifications-api";
import { isSupportedGuildNotificationTrigger } from "./utils/notification-settings.utils";

type PendingJob = NotificationJobsResponseDto["pending"][number];

type HistoryJob = NotificationJobsResponseDto["history"][number];

const useNotificationsOverview = () => {
  const guildId = useGuildId() ?? "";
  const sync = useGuildDiscordSync();

  const options = {
    query: { enabled: Boolean(guildId), placeholderData: undefined },
  };

  const targetsQuery = useGetGuildTargets({ guildId }, options);
  const rulesQuery = useGetGuildRules({ guildId }, options);

  return {
    guildId,
    sync,
    hasRequiredPermissions: sync.permissionStatus === "ok",
    targetsQuery,
    rulesQuery,
    isLoading: targetsQuery.isPending || rulesQuery.isPending,
  };
};

export const useNotificationChannels = () => {
  const { sync, hasRequiredPermissions, targetsQuery, rulesQuery, isLoading } =
    useNotificationsOverview();

  const targets = targetsQuery.data ?? [];

  return {
    sync,
    hasRequiredPermissions,
    targets,
    rules: rulesQuery.data?.items ?? [],
    targetsLoad: {
      isLoading: isLoading || (!targets.length && sync.query.isLoading),
      isError: targetsQuery.isError || rulesQuery.isError,
      isRetrying: targetsQuery.isFetching || rulesQuery.isFetching,
      retry: () => {
        if (targetsQuery.isError) void targetsQuery.refetch();

        if (rulesQuery.isError) void rulesQuery.refetch();
      },
    },
  };
};

export const useNotificationRules = () => {
  const { guildId, sync, hasRequiredPermissions, rulesQuery, isLoading } =
    useNotificationsOverview();

  const jobsQuery = useGetGuildJobs(
    { guildId },
    {
      query: {
        enabled: Boolean(guildId),
        placeholderData: undefined,
        refetchInterval: refetchGuildJobsWhilePending,
      },
    },
  );

  const limits = rulesQuery.data?.limits;

  const rules =
    rulesQuery.data?.items.filter((rule) =>
      isSupportedGuildNotificationTrigger(rule.triggerType),
    ) ?? [];

  const { pending, history } = jobsQuery.data ?? { pending: [], history: [] };
  const pendingByRule = groupBy(pending, (job) => job.ruleId);
  const historyByRule = groupBy(history, (job) => job.ruleId);

  return {
    guildId,
    sync,
    hasRequiredPermissions,
    rulesLoad: {
      isLoading: isLoading || (!rules.length && sync.query.isLoading),
      isError: rulesQuery.isError && !rulesQuery.data,
      isRetrying: rulesQuery.isFetching,
      retry: () => void rulesQuery.refetch(),
    },
    rules,
    limits,
    isRuleLimitReached:
      limits !== undefined && limits.ruleCount >= limits.ruleLimit,
    getNextJob: (ruleId: number): PendingJob | undefined =>
      minBy(pendingByRule[ruleId] ?? [], (job) =>
        new Date(job.scheduledFor).getTime(),
      ),
    getLastJob: (ruleId: number): HistoryJob | undefined =>
      minBy(
        historyByRule[ruleId] ?? [],
        (job) => -new Date(job.updatedAt).getTime(),
      ),
  };
};

export type NotificationRulesOverview = ReturnType<typeof useNotificationRules>;
