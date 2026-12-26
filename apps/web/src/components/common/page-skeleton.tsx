import { ThemeLoadingArt } from "@/themes/adapters";
import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { FilterBar } from "@/components/common/filter-bar";
import { InlineSearchFieldSkeleton } from "@/components/common/inline-search-field-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";

export const PageSkeleton = () => (
  <ScrollArea data-under-top-bar aria-busy="true" className="h-full min-h-0">
    <FilterBar search={<InlineSearchFieldSkeleton />} />
    <div className="relative">
      <CardListSkeleton card={<ListTileSkeleton />} />
      <div className="pointer-events-none absolute inset-x-0 top-[min(30%,12rem)] empty:hidden">
        <ThemeLoadingArt />
      </div>
    </div>
  </ScrollArea>
);
