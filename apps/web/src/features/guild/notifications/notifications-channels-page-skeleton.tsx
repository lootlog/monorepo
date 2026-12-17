import { NotificationChannelRowsSkeleton } from "./notification-channel-rows-skeleton";
import { NotificationsTabSkeleton } from "./notifications-tab-skeleton";

export const NotificationsChannelsPageSkeleton = () => (
  <NotificationsTabSkeleton>
    <NotificationChannelRowsSkeleton />
  </NotificationsTabSkeleton>
);
