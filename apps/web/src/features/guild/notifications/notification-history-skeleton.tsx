import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { NotificationTileSkeleton } from "./notification-tile-skeleton";
import { NotificationsTabSkeleton } from "./notifications-tab-skeleton";

export const NotificationHistorySkeleton = () => (
  <NotificationsTabSkeleton
    actions={
      <>
        <Skeleton data-toolbar-filter className="h-10 w-36 rounded-md" />
      </>
    }
  >
    <CardListSkeleton rows={8} card={<NotificationTileSkeleton />} />
  </NotificationsTabSkeleton>
);
