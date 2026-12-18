import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { BattlePanelWarriorSkeleton } from "./battle-panel-warrior-skeleton";

export const BattlePanelTeamColumnSkeleton = () => (
  <div className="min-w-0">
    <div className="mb-1 text-xs">
      <SkeletonLine className="h-2.5 w-20" />
    </div>
    <BattlePanelWarriorSkeleton />
  </div>
);
