import { infiniteQueryOptions } from "@tanstack/react-query";
import {
  listGuildActivityLogs,
  getListGuildActivityLogsQueryKey,
  ListGuildActivityLogsSourceItem,
  ListGuildActivityLogsTypeItem,
  type ListGuildActivityLogsParams,
  type ListGuildActivityLogsSourceItem as ActivitySource,
  type ListGuildActivityLogsTypeItem as ActivityType,
} from "@lootlog/client/activity";

export const ACTIVITY_LOGS_PAGE_LIMIT = 20;

export type ActivityLogsQueryOptions = {
  guildId?: string;
  types?: ActivityType[];
  sources?: ActivitySource[];
  startDate?: string;
  endDate?: string;
  clanName?: string;
  world?: string;
  limit?: number;
  name?: string;
};

const activityLogTypeValues = Object.values(ListGuildActivityLogsTypeItem);

const activityLogSourceValues = Object.values(ListGuildActivityLogsSourceItem);

const isActivityLogType = (value: string): value is ActivityType =>
  activityLogTypeValues.some((type) => type === value);

const isActivityLogSource = (value: string): value is ActivitySource =>
  activityLogSourceValues.some((source) => source === value);

export const getActivityLogTypes = (values: string[]): ActivityType[] =>
  values.filter(isActivityLogType);

export const getActivityLogSources = (values: string[]): ActivitySource[] =>
  values.filter(isActivityLogSource);

const createActivityLogsQueryParams = ({
  types,
  sources,
  startDate,
  endDate,
  clanName,
  world,
  limit = ACTIVITY_LOGS_PAGE_LIMIT,
  name,
}: Omit<ActivityLogsQueryOptions, "guildId">): ListGuildActivityLogsParams => ({
  type: types?.length ? types : undefined,
  source: sources?.length ? sources : undefined,
  startDate: startDate || undefined,
  endDate: endDate || undefined,
  playerName: name || undefined,
  clanName: clanName || undefined,
  world: world || undefined,
  limit,
});

export const activityLogsInfiniteQueryOptions = ({
  guildId,
  ...options
}: ActivityLogsQueryOptions) => {
  const baseParams = createActivityLogsQueryParams(options);

  return infiniteQueryOptions({
    queryKey: getListGuildActivityLogsQueryKey(
      { guildId: guildId ?? "" },
      baseParams,
    ),
    queryFn: ({
      pageParam,
      signal,
    }: {
      pageParam: string | undefined;
      signal: AbortSignal;
    }) =>
      listGuildActivityLogs(
        { guildId: guildId ?? "" },
        {
          ...baseParams,
          cursor: pageParam,
        },
        { signal },
      ),
    enabled: Boolean(guildId),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.nextCursor : undefined,
  });
};
