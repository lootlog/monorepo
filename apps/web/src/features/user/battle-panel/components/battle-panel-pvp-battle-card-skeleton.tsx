import { cn } from "cn";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { BattleMatchupSkeleton } from "./battle-matchup-skeleton";

export const BattlePanelPvpBattleCardSkeleton = () => (
  <div
    data-list-tile
    className={cn("py-3", LIST_TILE_RULE_CLASS, LIST_TILE_INSET_CLASS)}
  >
    <div className="flex items-start justify-between gap-3">
      <Skeleton className="h-6 w-20 rounded-md" />
      <div className="text-xs">
        <SkeletonLine className="h-3 w-16" />
      </div>
    </div>
    <BattleMatchupSkeleton />
  </div>
);
