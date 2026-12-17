import { Skeleton } from "@lootlog/ui/components/skeleton";

const PILL_WIDTHS = [
  ["w-16", "w-16", "w-18", "w-28", "w-20", "w-18", "w-16", "w-16"],
  ["w-24", "w-20", "w-20", "w-20", "w-20", "w-14", "w-14", "w-24"],
  [],
] as const;

export const LootsFiltersSidebarSkeleton = () => (
  <div aria-hidden="true" className="flex h-full w-[340px] shrink-0 flex-col">
    <div className="flex min-h-(--filter-bar-min-height) shrink-0 items-center gap-2 pr-2 pl-4">
      <Skeleton className="h-3 w-28" />
      <Skeleton className="ml-auto size-8 rounded-lg" />
    </div>
    <div className="flex flex-wrap gap-1.5 px-4 pt-1 pb-4">
      <Skeleton className="h-8 w-24 rounded-lg" />
      <Skeleton className="h-8 w-16 rounded-lg" />
      <Skeleton className="h-8 w-16 rounded-lg" />
      <Skeleton className="h-8 w-full rounded-lg" />
    </div>

    {PILL_WIDTHS.map((pills, sectionIndex) => (
      <div key={sectionIndex}>
        <div className="flex h-9 items-center gap-2 pr-2 pl-4">
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="space-y-3 px-4 pt-1 pb-4">
          <Skeleton className="h-9 w-full rounded-lg" />
          {pills.length > 0 && (
            <div className="space-y-2">
              <Skeleton className="h-3 w-16" />
              <div className="flex flex-wrap gap-1.5">
                {pills.map((width, pillIndex) => (
                  <Skeleton
                    key={pillIndex}
                    className={`h-8 rounded-lg ${width}`}
                  />
                ))}
              </div>
            </div>
          )}
          <Skeleton className="ml-auto h-9 w-52 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);
