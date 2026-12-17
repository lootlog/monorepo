import { createFileRoute } from "@tanstack/react-router";
import { ActivityLogs } from "@/features/guild/activity-logs/activity-logs";
import { ActivityLogsPageSkeleton } from "@/features/guild/activity-logs/activity-logs-page-skeleton";
import {
  activityLogsInfiniteQueryOptions,
  getActivityLogSources,
  getActivityLogTypes,
} from "@/features/guild/activity-logs/activity-logs.queries";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";
import { prefetchRouteInfiniteQuery } from "@/lib/router/route-prefetch";
import { readGuildWorld } from "@/hooks/context/use-guild-world";
import { activityLogsSearchParams } from "@/hooks/use-activity-logs-filters";

export const Route = createFileRoute("/_authenticated/$guildId/activity-logs")({
  staticData: {
    navigation: ({ t }) => ({ label: t("common.breadcrumbs.activityLogs") }),
  },
  validateSearch: activityLogsSearchParams.decode,
  loader: ({ abortController, context, location, params }) =>
    withRouteLoaderCancellation(abortController, async () => {
      const { types, sources, startDate, endDate, name, clanName } =
        activityLogsSearchParams.read(location.search);

      const world =
        readGuildWorld(params.guildId, location.searchStr) ?? undefined;

      void prefetchRouteInfiniteQuery(
        context.queryClient,
        activityLogsInfiniteQueryOptions({
          guildId: params.guildId,
          types: getActivityLogTypes(types),
          sources: getActivityLogSources(sources),
          startDate,
          endDate,
          name,
          clanName,
          world,
          limit: 20,
        }),
      ).catch(() => undefined);

      return null;
    }),
  component: ActivityLogs,
  pendingComponent: ActivityLogsPageSkeleton,
});
