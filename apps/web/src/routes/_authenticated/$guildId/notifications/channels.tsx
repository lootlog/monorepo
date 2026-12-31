import { createFileRoute } from "@tanstack/react-router";
import { NotificationsChannelsPage } from "@/features/guild/notifications/notifications-channels-page";
import { NotificationsChannelsPageSkeleton } from "@/features/guild/notifications/notifications-channels-page-skeleton";
import { prefetchNotificationsOverview } from "@/features/guild/notifications/notifications-api";

export const Route = createFileRoute(
  "/_authenticated/$guildId/notifications/channels",
)({
  staticData: {
    navigation: ({ t }) => ({
      label: t("common.breadcrumbs.notificationChannels"),
      tab: true,
    }),
  },
  loader: async ({ context, params }) => {
    prefetchNotificationsOverview(
      context.queryClient,
      params.guildId,
      "channels",
    );

    return null;
  },
  component: NotificationsChannelsPage,
  pendingComponent: NotificationsChannelsPageSkeleton,
});
