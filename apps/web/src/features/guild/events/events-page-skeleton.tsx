import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { FilterBar } from "@/components/common/filter-bar";
import { InlineSearchFieldSkeleton } from "@/components/common/inline-search-field-skeleton";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { EventListCardSkeleton } from "./event-list-card-skeleton";

export const EventsPageSkeleton = () => (
  <div aria-busy="true" className="min-h-0 flex-1 overflow-hidden">
    <FilterBar
      createAction={
        <Skeleton data-toolbar-create className="h-10 w-32 rounded-control" />
      }
      search={<InlineSearchFieldSkeleton />}
    />
    <CardListSkeleton rows={4} card={<EventListCardSkeleton />} />
  </div>
);
