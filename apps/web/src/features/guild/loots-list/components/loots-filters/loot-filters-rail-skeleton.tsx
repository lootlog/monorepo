import { Skeleton } from "@lootlog/ui/components/skeleton";

export const LootFiltersRailSkeleton = () => (
  <div aria-hidden="true" className="flex w-full flex-col">
    <div className="flex min-h-(--filter-bar-min-height) items-center justify-center">
      <Skeleton className="h-8 w-16 rounded-lg" />
    </div>
    <div className="flex flex-col items-center gap-1 p-1.5">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={`section-${index}`} className="h-14 w-full rounded-lg" />
      ))}
      <div className="h-2" />
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={`quick-${index}`} className="h-14 w-full rounded-lg" />
      ))}
    </div>
  </div>
);
