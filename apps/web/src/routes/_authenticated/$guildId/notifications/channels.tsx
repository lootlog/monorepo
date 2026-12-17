import {
  getGetGuildRulesQueryOptions,
  getGetGuildTargetsQueryOptions,
  getGetGuildDiscordSyncStatusQueryOptions,
} from "@lootlog/client/main";
import { createFileRoute } from "@tanstack/react-router";
import { NotificationsChannelsPage } from "@/features/guild/notifications/notifications-channels-page";
import { NotificationsChannelsPageSkeleton } from "@/features/guild/notifications/notifications-channels-page-skeleton";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";
import { prefetchRouteQuery } from "@/lib/router/route-prefetch";

export const Route = createFileRoute(
  "/_authenticated/$guildId/notifications/channels",
)({
  staticData: {
    navigation: ({ t }) => ({
      label: t("common.breadcrumbs.notificationChannels"),
      tab: true,
    }),
  },
  loader: ({ abortController, context, params }) =>
    withRouteLoaderCancellation(abortController, async () => {
      void Promise.all([
        prefetchRouteQuery(
          context.queryClient,
          getGetGuildTargetsQueryOptions({
            guildId: params.guildId,
          }),
        ),
        prefetchRouteQuery(
          context.queryClient,
          getGetGuildRulesQueryOptions({
            guildId: params.guildId,
          }),
        ),
        prefetchRouteQuery(
          context.queryClient,
          getGetGuildDiscordSyncStatusQueryOptions({
            guildId: params.guildId,
          }),
        ),
      ]).catch(() => undefined);

      return null;
    }),
  component: NotificationsChannelsPage,
  pendingComponent: NotificationsChannelsPageSkeleton,
});
