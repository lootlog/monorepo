import { Skeleton } from "@lootlog/ui/components/skeleton";

export const StatsFiltersSkeleton = ({ count = 3 }: { count?: number }) => (
  <>
    {Array.from({ length: count }, (_, index) => (
      <Skeleton
        key={index}
        aria-hidden="true"
        className="hidden h-10 w-[200px] rounded-lg xl:block"
      />
    ))}
  </>
);
