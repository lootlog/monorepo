import { prefetchNotificationsOverview } from "@/features/guild/notifications/notifications-api";

import { createFileRoute } from "@tanstack/react-router";
import { NotificationsSettings } from "@/features/guild/notifications/notifications-settings";
import { NotificationsPageSkeleton } from "@/features/guild/notifications/notifications-page-skeleton";

export const Route = createFileRoute("/_authenticated/$guildId/notifications/")(
  {
    loader: async ({ context, params }) => {
      prefetchNotificationsOverview(
        context.queryClient,
        params.guildId,
        "rules",
      );

      return null;
    },
    component: NotificationsSettings,
    pendingComponent: NotificationsPageSkeleton,
  },
);
