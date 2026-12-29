import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import {
  TIMER_ROW_CLASS,
  getTimerCellClassName,
  getTimerGroupClassName,
} from "./timers-layout";
import {
  LIST_GROUP_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";

const GROUP_SIZES = [3, 5];

export const TimersListSkeleton = ({ viewMode }: { viewMode: ViewMode }) => (
  <div aria-hidden="true">
    {GROUP_SIZES.map((size, groupIndex) => (
      <div key={groupIndex}>
        <div className={cn(LIST_GROUP_HEADING_CLASS, LIST_TILE_INSET_CLASS)}>
          <Skeleton className="h-3 w-20" />
        </div>
        <div className="overflow-hidden">
          <div className={getTimerGroupClassName(viewMode)}>
            {Array.from({ length: size }).map((_, index) => (
              <div
                key={index}
                data-list-tile
                className={getTimerCellClassName(viewMode)}
              >
                <div className={TIMER_ROW_CLASS}>
                  <Skeleton className="h-10 w-8 shrink-0 rounded-lg" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                  <Skeleton className="h-8 w-20 shrink-0" />
                  <Skeleton className="size-8 shrink-0 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    ))}
  </div>
);
