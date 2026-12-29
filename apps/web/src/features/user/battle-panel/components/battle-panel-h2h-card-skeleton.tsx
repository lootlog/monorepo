import { cn } from "cn";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";

import { BattlePanelWarriorSkeleton } from "./battle-panel-warrior-skeleton";

type BattlePanelH2hCardSkeletonProps = {
  withRatingDelta?: boolean;
};

export const BattlePanelH2hCardSkeleton = ({
  withRatingDelta = false,
}: BattlePanelH2hCardSkeletonProps) => (
  <div
    data-list-tile
    className={cn("py-3", LIST_TILE_RULE_CLASS, LIST_TILE_INSET_CLASS)}
  >
    <div className="flex items-center justify-between gap-3">
      <BattlePanelWarriorSkeleton />
      <SkeletonLine className="h-4 w-16" />
    </div>
    <div className="mt-1 flex h-6 items-center justify-between pl-8">
      <SkeletonLine className="h-3 w-24" />
      {withRatingDelta && <SkeletonLine className="h-3 w-16" />}
    </div>
  </div>
);
