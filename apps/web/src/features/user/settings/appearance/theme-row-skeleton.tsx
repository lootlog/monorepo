import {
  getListTileLinkClassName,
  LIST_TILE_ACTIONS_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";

export const ThemeRowSkeleton = ({ action = false }: { action?: boolean }) => (
  <li
    data-list-tile
    className={cn("@container/theme flex items-center", LIST_TILE_RULE_CLASS)}
  >
    <div className={getListTileLinkClassName(action)}>
      <Skeleton className="h-10 w-14 shrink-0 @min-[23rem]/theme:w-18 @min-[26rem]/theme:w-20 rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="text-sm">
          <SkeletonLine className="h-3.5 w-24" />
        </div>
        <div className="text-xs leading-tight">
          <SkeletonLine className="h-3 w-40 max-w-full" />
        </div>
      </div>
      <Skeleton className="hidden h-4 w-14 shrink-0 rounded-md @min-[29rem]/theme:block" />
    </div>
    {action && (
      <div className={LIST_TILE_ACTIONS_CLASS}>
        <Skeleton className="size-8 rounded-md" />
      </div>
    )}
  </li>
);
