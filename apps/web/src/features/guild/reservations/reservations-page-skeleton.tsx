import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { FilterBar } from "@/components/common/filter-bar";
import { InlineSearchFieldSkeleton } from "@/components/common/inline-search-field-skeleton";
import { useViewMode } from "@/hooks/use-view-mode";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ReservationCardSkeleton } from "./reservation-card-skeleton";
import {
  getReservationCollectionClassName,
  RESERVATIONS_GRID_MEDIA_QUERY,
  RESERVATIONS_VIEW_MODE_KEY,
} from "./reservation-collection-layout";

export const ReservationsPageSkeleton = () => {
  const { viewMode, canChooseViewMode } = useViewMode(
    RESERVATIONS_VIEW_MODE_KEY,
    "grid",
    RESERVATIONS_GRID_MEDIA_QUERY,
    "grid",
  );

  return (
    <div aria-busy="true" className="min-h-0 flex-1 overflow-hidden">
      <FilterBar search={<InlineSearchFieldSkeleton />}>
        <Skeleton data-toolbar-filter className="h-10 w-32 rounded-md" />
        {canChooseViewMode && (
          <Skeleton className="h-10 w-20 rounded-control" />
        )}
      </FilterBar>
      <CardListSkeleton
        rows={8}
        className={getReservationCollectionClassName(viewMode)}
        card={<ReservationCardSkeleton viewMode={viewMode} />}
      />
    </div>
  );
};
