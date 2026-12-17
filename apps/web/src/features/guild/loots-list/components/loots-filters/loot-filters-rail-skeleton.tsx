import { Skeleton } from "@lootlog/ui/components/skeleton";

export const LootFiltersRailSkeleton = () => (
  <div aria-hidden="true" className="flex w-14 flex-col">
    <div className="flex min-h-(--filter-bar-min-height) items-center justify-center border-b border-sidebar-border">
      <Skeleton className="size-9 rounded-lg" />
    </div>
    <div className="flex flex-col items-center gap-1 py-2">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={`section-${index}`} className="size-9 rounded-lg" />
      ))}
      <div className="my-1 h-px w-6 bg-sidebar-border" />
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={`quick-${index}`} className="size-9 rounded-lg" />
      ))}
    </div>
  </div>
);
