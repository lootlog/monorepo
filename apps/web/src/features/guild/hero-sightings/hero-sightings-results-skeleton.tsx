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
        <div className="col-span-2 col-start-2 row-start-1 flex flex-col gap-0.5 self-center xl:col-span-1">
          <div className="text-sm">
            <SkeletonLine className="h-3.5 w-3/4" />
          </div>
          <div className="text-xs">
            <SkeletonLine className="h-3 w-1/2" />
          </div>
        </div>
        <div className="col-span-2 col-start-2 row-start-2 flex flex-col gap-1 xl:col-span-1 xl:col-start-3 xl:row-start-1">
          <div className="text-sm">
            <SkeletonLine className="h-3.5 w-2/3" />
          </div>
          <div className="text-xs">
            <SkeletonLine className="h-3 w-1/3" />
          </div>
        </div>
        <div className="col-span-2 col-start-2 row-start-3 flex items-center gap-x-2 xl:col-span-1 xl:col-start-4 xl:row-start-1 xl:flex-col xl:items-start xl:gap-0.5">
          <div className="text-sm">
            <SkeletonLine className="h-3.5 w-16" />
          </div>
          <div className="text-xs">
            <SkeletonLine className="h-3 w-20" />
          </div>
        </div>
        <Skeleton className="col-start-2 row-start-4 h-7 w-40 max-w-full self-center rounded-full xl:col-start-5 xl:row-start-1" />
        <Skeleton className="col-start-3 row-start-4 h-8 w-28 self-center justify-self-end rounded-lg xl:col-start-6 xl:row-start-1" />
      </div>
    ))}
  </div>
);
