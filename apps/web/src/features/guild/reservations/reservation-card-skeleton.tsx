import type { FC } from "react";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ReservationCardLayout } from "./reservation-card-layout";
import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";

type ReservationCardSkeletonProps = {
  viewMode?: ViewMode;
};

const title = (
  <div className="flex h-5 items-center gap-1.5">
    <Skeleton className="h-4 w-24 max-w-full" />
    <Skeleton className="h-3 w-10" />
  </div>
);

const status = (
  <div className="flex h-5 items-center gap-2">
    <Skeleton className="size-2 rounded-full" />
    <Skeleton className="h-3.5 w-24" />
  </div>
);

const actions = (
  <div className="flex shrink-0 items-center gap-2">
    <Skeleton className="size-8 rounded-md" />
    <Skeleton className="h-3.5 w-16 max-sm:w-3" />
  </div>
);

export const ReservationCardSkeleton: FC<ReservationCardSkeletonProps> = ({
  viewMode = "grid",
}) => (
  <ReservationCardLayout
    viewMode={viewMode}
    title={title}
    status={status}
    actions={actions}
    images={Array.from({ length: 4 }, (_, index) => (
      <Skeleton key={index} className="h-10 w-8 shrink-0 rounded-lg" />
    ))}
  />
);
