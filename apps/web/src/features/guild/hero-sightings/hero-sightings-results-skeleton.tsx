import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { HERO_SIGHTING_ROW_CLASS } from "./hero-sighting-layout";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import {
  LIST_BAND_HEADING_CLASS,
  LIST_GROUP_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";

const SKELETON_ROWS = 6;

export const HeroSightingsResultsSkeleton = () => (
  <div aria-busy="true">
    <div
      className={cn(
        LIST_GROUP_HEADING_CLASS,
        LIST_TILE_INSET_CLASS,
        LIST_BAND_HEADING_CLASS,
      )}
    >
      <Skeleton className="h-3 w-24" />
    </div>
    {Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <div
        key={index}
        data-list-tile
        className={cn(HERO_SIGHTING_ROW_CLASS, LIST_TILE_RULE_CLASS)}
      >
        <Skeleton className="size-9 rounded-lg xl:row-start-1" />
        <div className="col-start-2 row-start-1 flex flex-col gap-0.5 self-center xl:col-span-1">
          <div className="text-sm">
            <SkeletonLine className="h-3.5 w-3/4" />
          </div>
          <div className="text-xs">
            <SkeletonLine className="h-3 w-1/2" />
          </div>
        </div>
        <div className="col-start-2 col-end-4 row-start-2 flex flex-col gap-1 xl:col-start-3 xl:row-start-1">
          <div className="text-sm">
            <SkeletonLine className="h-3.5 w-2/3" />
          </div>
          <div className="text-xs">
            <SkeletonLine className="h-3 w-1/3" />
          </div>
        </div>
        <div className="col-start-2 row-start-3 flex flex-col items-start gap-0.5 xl:col-start-4 xl:row-start-1">
          <div className="text-sm">
            <SkeletonLine className="h-3.5 w-16" />
          </div>
          <div className="text-xs">
            <SkeletonLine className="h-3 w-20" />
          </div>
        </div>
        <div className="col-start-2 col-end-4 row-start-4 flex min-w-0 flex-wrap items-center gap-1 xl:col-end-6 xl:col-start-5 xl:row-start-1">
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="col-start-3 row-start-1 size-8 rounded-lg xl:col-start-6" />
      </div>
    ))}
  </div>
);
