import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { TileChevron } from "@/components/common/tile-chevron";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import { DASHBOARD_RECENT_BATTLES_PARAMS } from "./dashboard-recent-battles-params";

const WARRIOR_LINE_WIDTHS = ["w-1/2", "w-2/3"];

export const DashboardRecentBattlesSkeleton = () => (
  <CardListSkeleton
    rows={DASHBOARD_RECENT_BATTLES_PARAMS.size}
    card={
      <ListTileSkeleton
        media="badge"
        actions={2}
        trailing={
          <span className="flex h-10 items-center">
            <TileChevron />
          </span>
        }
      >
        {WARRIOR_LINE_WIDTHS.map((width) => (
          <div key={width} className="flex h-7 items-center gap-2">
            <Skeleton className="size-7 shrink-0 rounded-sm" />
            <Skeleton className={cn("h-4", width)} />
          </div>
        ))}
      </ListTileSkeleton>
    }
  />
);
