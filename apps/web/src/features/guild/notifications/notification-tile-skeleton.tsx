import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { Skeleton } from "@lootlog/ui/components/skeleton";

export const NotificationTileSkeleton = () => (
  <ListTileSkeleton
    media="none"
    trailing={<Skeleton className="h-5 w-16 shrink-0 rounded-full" />}
  >
    <div className="flex h-5 items-center">
      <Skeleton className="h-4 w-40 max-w-2/3" />
    </div>
    <div className="flex h-lh items-center gap-3 text-xs leading-tight">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-3 w-16" />
    </div>
  </ListTileSkeleton>
);
