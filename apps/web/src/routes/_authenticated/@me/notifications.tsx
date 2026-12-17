import { createFileRoute } from "@tanstack/react-router";
import { UserNotifications } from "@/features/user/notifications/notifications";
import { UserNotificationsPageSkeleton } from "@/features/user/notifications/notifications-page-skeleton";
import {
  getGetUserTargetsQueryOptions,
  getGetWatchedItemsQueryOptions,
  getGetCurrentUserAccessibleGuildsQueryOptions,
} from "@lootlog/client/main";

import { withRouteLoaderCancellation } from "@/lib/router/route-errors";
import { prefetchRouteQuery } from "@/lib/router/route-prefetch";

export const Route = createFileRoute("/_authenticated/@me/notifications")({
  staticData: {
    navigation: ({ t }) => ({ label: t("layout.navigation.notifications") }),
  },
  component: UserNotifications,
  pendingComponent: UserNotificationsPageSkeleton,
  loader: ({ abortController, context }) =>
    withRouteLoaderCancellation(abortController, async () => {
      void Promise.all([
        prefetchRouteQuery(
          context.queryClient,
          getGetCurrentUserAccessibleGuildsQueryOptions(),
        ),
        prefetchRouteQuery(
          context.queryClient,
          getGetUserTargetsQueryOptions(),
        ),
        prefetchRouteQuery(
          context.queryClient,
          getGetWatchedItemsQueryOptions(),
        ),
      ]).catch(() => undefined);

      return null;
    }),
});
