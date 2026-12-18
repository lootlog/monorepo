import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { Skeleton } from "@lootlog/ui/components/skeleton";

export const NotificationRuleRowSkeleton = ({
  channel = false,
}: {
  channel?: boolean;
}) => (
  <ListTileSkeleton media={channel ? "box" : "none"} actions={1}>
    <div className="flex h-5 items-center">
      <Skeleton className="h-4 w-40 max-w-2/3" />
    </div>
    <div className="flex h-5 items-center">
      <Skeleton className="h-3.5 w-72 max-w-full" />
    </div>
    <div className="flex h-4 items-center gap-4">
      <Skeleton className="h-3 w-20" />
      {!channel && <Skeleton className="h-3 w-28" />}
    </div>
  </ListTileSkeleton>
);
