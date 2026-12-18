import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import { BattleTeamMemberSkeleton } from "./battle-team-member-skeleton";

type BattleTeamSkeletonProps = {
  align: "start" | "end";
  className?: string;
};

export const BattleTeamSkeleton = ({
  align,
  className,
}: BattleTeamSkeletonProps) => (
  <section
    className={cn(
      "flex min-w-0 flex-col gap-3 py-4",
      LIST_TILE_INSET_CLASS,
      className,
    )}
  >
    <div
      className={cn(
        "flex h-6 items-center justify-between gap-3 text-xs",
        align === "end" && "@md:flex-row-reverse",
      )}
    >
      <SkeletonLine className="h-3 w-24" />
      <Skeleton className="h-6 w-20 rounded-md" />
    </div>
    <div className={cn("flex", align === "end" && "@md:justify-end")}>
      <BattleTeamMemberSkeleton />
    </div>
  </section>
);
