import { NotificationRuleGroupsSkeleton } from "./notification-rule-groups-skeleton";
import { NotificationsTabSkeleton } from "./notifications-tab-skeleton";

export const NotificationsPageSkeleton = () => (
  <NotificationsTabSkeleton>
    <NotificationRuleGroupsSkeleton />
  </NotificationsTabSkeleton>
);
