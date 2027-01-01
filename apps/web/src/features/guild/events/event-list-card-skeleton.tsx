import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { Skeleton } from "@lootlog/ui/components/skeleton";

type EventListCardSkeletonProps = {
  canDeleteEvent?: boolean;
};

export const EventListCardSkeleton = ({
  canDeleteEvent = false,
}: EventListCardSkeletonProps) => (
  <ListTileSkeleton media="none" actions={canDeleteEvent ? 2 : 1}>
    <div className="flex h-5 items-center gap-2">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-5 w-16 rounded-full" />
    </div>
    <div className="flex h-4 items-center gap-3">
      <Skeleton className="h-3 w-16" />
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-3 w-32" />
    </div>
  </ListTileSkeleton>
);
