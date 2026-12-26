import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { TileChevron } from "@/components/common/tile-chevron";
import { DASHBOARD_RECENT_BATTLES_PARAMS } from "./dashboard-recent-battles-params";

export const DashboardRecentBattlesSkeleton = () => (
  <CardListSkeleton
    rows={DASHBOARD_RECENT_BATTLES_PARAMS.size}
    card={
      <ListTileSkeleton
        media="badge"
        density="compact"
        actions={2}
        trailing={
          <span className="flex h-10 items-center">
            <TileChevron />
          </span>
        }
      />
    }
  />
);
