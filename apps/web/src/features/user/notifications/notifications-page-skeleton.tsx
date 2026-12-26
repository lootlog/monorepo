import { DmTargetLayout } from "./components/dm-target-layout";
import { UserNotificationsLayout } from "./user-notifications-layout";
import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { BandSection } from "@lootlog/ui/components/band-section";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";

export const UserNotificationsPageSkeleton = () => {
  const { t } = useTranslation();

  return (
    <UserNotificationsLayout loading>
      <BandSection
        id="user-notifications-dm-skeleton"
        title={t("settings.userNotifications.dm.sectionTitle")}
        tiled
      >
        <DmTargetLayout
          status={<Skeleton className="h-4 w-20" />}
          actions={<Skeleton className="h-8 w-44 max-w-full rounded-control" />}
        >
          <Skeleton className="h-4 w-32 max-w-full" />
          <Skeleton className="h-3 w-36 max-w-full" />
        </DmTargetLayout>
      </BandSection>
      <BandSection
        id="user-notifications-watched-items-skeleton"
        title={t("settings.userNotifications.watchList.title")}

        tiled
        trailing={
          <div className="flex items-center gap-1">
            <Skeleton className="size-11 rounded-control md:h-10 md:w-32" />
            <Skeleton className="size-10 rounded-control" />
          </div>
        }
      >
        <div className="flex h-12 items-center px-4">
          <Skeleton className="h-4 w-44" />
        </div>
        <CardListSkeleton rows={4} card={<ListTileSkeleton actions={1} />} />
      </BandSection>
    </UserNotificationsLayout>
  );
};
