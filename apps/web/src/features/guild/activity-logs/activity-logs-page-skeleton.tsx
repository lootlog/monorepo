import { Skeleton } from "@lootlog/ui/components/skeleton";
import { FilterBar } from "@/components/common/filter-bar";
import { InlineSearchFieldSkeleton } from "@/components/common/inline-search-field-skeleton";
import { cn } from "cn";
import { ActivityLogsResultsSkeleton } from "./components/activity-logs-results-skeleton";

const FILTER_WIDTHS = {
  clan: "w-[200px]",
  type: "w-[140px]",
  source: "w-[140px]",
  dateRange: "w-[130px]",
};

export const ActivityLogsPageSkeleton = () => (
  <div aria-busy="true" className="min-h-0 flex-1 overflow-hidden">
    <FilterBar search={<InlineSearchFieldSkeleton />}>
      {Object.entries(FILTER_WIDTHS).map(([filter, width]) => (
        <Skeleton
          key={filter}
          className={cn("hidden h-10 rounded-md xl:block", width)}
        />
      ))}
    </FilterBar>
    <ActivityLogsResultsSkeleton />
  </div>
);
