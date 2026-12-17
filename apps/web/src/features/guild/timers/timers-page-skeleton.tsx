import { useViewMode } from "@/hooks/use-view-mode";
import { FilterBar } from "@/components/common/filter-bar";
import { InlineSearchFieldSkeleton } from "@/components/common/inline-search-field-skeleton";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { TimersListSkeleton } from "./timers-list-skeleton";
import { TIMERS_GRID_MEDIA_QUERY, TIMERS_VIEW_MODE_KEY } from "./timers-layout";

export const TimersPageSkeleton = () => {
  const { viewMode, canChooseViewMode } = useViewMode(
    TIMERS_VIEW_MODE_KEY,
    "list",
    TIMERS_GRID_MEDIA_QUERY,
  );

  return (
    <div aria-busy="true" className="min-h-0 flex-1 overflow-hidden">
      <FilterBar
        createAction={
          <>
            <Skeleton
              data-toolbar-create
              className="h-10 w-32 rounded-control"
            />
            {canChooseViewMode && (
              <Skeleton className="h-10 w-20 rounded-control" />
            )}
          </>
        }
        search={<InlineSearchFieldSkeleton />}
      >
        <Skeleton className="h-10 w-32 rounded-control" />
        <Skeleton className="h-10 w-28 rounded-control" />
      </FilterBar>
      <TimersListSkeleton viewMode={viewMode} />
    </div>
  );
};
