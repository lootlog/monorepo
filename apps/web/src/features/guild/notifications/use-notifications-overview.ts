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

export const useNotificationsOverview = () => {
  const guildId = useGuildId() ?? "";
  const hasGuildId = Boolean(guildId);
  const sync = useGuildDiscordSync();

  const targetsQuery = useGetGuildTargets(
    { guildId },
    {
      query: {
        enabled: hasGuildId,
      },
    },
  );

  const rulesQuery = useGetGuildRules(
    { guildId },
    {
      query: {
        enabled: hasGuildId,
      },
    },
  );

  const jobsQuery = useGetGuildJobs(
    { guildId },
    {
      query: {
        enabled: hasGuildId,
        refetchInterval: refetchGuildJobsWhilePending,
      },
    },
  );

  const limits = rulesQuery.data?.limits;
  const targets = targetsQuery.data ?? [];

  const rules =
    rulesQuery.data?.items.filter((rule) =>
      isSupportedGuildNotificationTrigger(rule.triggerType),
    ) ?? [];

  const isLoading = targetsQuery.isLoading || rulesQuery.isLoading;
  const checkingPermissions = sync.query.isLoading;

  const pendingJobs = jobsQuery.data?.pending ?? [];
  const historyJobs = jobsQuery.data?.history ?? [];

  const pendingByRule = groupBy(pendingJobs, (job) => job.ruleId);
  const historyByRule = groupBy(historyJobs, (job) => job.ruleId);

  return {
    guildId,
    sync,
    hasRequiredPermissions: sync.permissionStatus === "ok",
    rulesLoad: {
      isLoading: isLoading || (!rules.length && checkingPermissions),
      isError: rulesQuery.isError && !rulesQuery.data,
      isRetrying: rulesQuery.isFetching,
      retry: () => void rulesQuery.refetch(),
    },
    targetsLoad: {
      isLoading: isLoading || (!targets.length && checkingPermissions),
      isError: targetsQuery.isError && !targetsQuery.data,
      isRetrying: targetsQuery.isFetching,
      retry: () => void targetsQuery.refetch(),
    },
    targets,
    rules,
    limits,
    isRuleLimitReached:
      limits !== undefined && limits.ruleCount >= limits.ruleLimit,
    jobs: jobsQuery.data,
    pendingJobs,
    historyJobs,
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

export type NotificationsOverview = ReturnType<typeof useNotificationsOverview>;
