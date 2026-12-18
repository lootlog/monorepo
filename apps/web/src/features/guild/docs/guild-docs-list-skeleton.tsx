import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { FilterBar } from "@/components/common/filter-bar";
import { InlineSearchFieldSkeleton } from "@/components/common/inline-search-field-skeleton";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";

export const GuildDocsListSkeleton = () => (
  <div aria-busy="true" className="min-h-0 flex-1 overflow-hidden">
    <FilterBar
      createAction={
        <Skeleton
          data-toolbar-create
          className="h-10 md:w-36 rounded-control"
        />
      }
      search={<InlineSearchFieldSkeleton />}
      toolbarMeta={<Skeleton className="h-4 w-16" />}
    >
      <Skeleton className="h-10 w-20 rounded-control" />
    </FilterBar>
    <CardListSkeleton rows={6} card={<ListTileSkeleton />} />
  </div>
);
