import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";
import { ItemSilhouetteSkeleton } from "./item-silhouette-skeleton";
import { PlayerSilhouetteSkeleton } from "./player-silhouette-skeleton";
import { LootEntryLayout } from "./loot-entry-layout";

type Props = {
  index?: number;
};

const PLAYER_COUNTS = [10, 1, 10, 3, 6, 2, 8, 4];

const TITLE_WIDTHS = ["w-36", "w-28", "w-44", "w-32"];

const LOCATION_WIDTHS = ["w-44", "w-56", "w-36", "w-48"];

export const LootsListItemSkeleton: React.FC<Props> = ({ index = 0 }) => {
  const playersCount = PLAYER_COUNTS[index % PLAYER_COUNTS.length] ?? 1;
  const titleWidth = TITLE_WIDTHS[index % TITLE_WIDTHS.length];
  const locationWidth = LOCATION_WIDTHS[index % LOCATION_WIDTHS.length];

  return (
    <div
      aria-hidden="true"
      className={cn("flex h-full flex-col", LIST_TILE_RULE_CLASS)}
    >
      <LootEntryLayout
        title={
          <div className="flex min-w-0 items-center gap-2">
            <Skeleton className={`h-4 ${titleWidth}`} />
            {index % 2 === 0 && <Skeleton className="h-5 w-12 rounded-md" />}
          </div>
        }
        actions={
          <div className="flex shrink-0 items-center gap-1">
            <Skeleton className="h-8 w-11 rounded-lg" />
            <Skeleton className="h-8 w-24 rounded-lg @[23rem]/entry:@max-[27rem]/entry:w-8" />
          </div>
        }
        players={Array.from({ length: playersCount }, (_, playerIndex) => (
          <div key={playerIndex} className="flex flex-col items-center gap-0.5">
            <PlayerSilhouetteSkeleton />
            <ItemSilhouetteSkeleton />
          </div>
        ))}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="flex min-h-5 min-w-0 flex-1 basis-32 items-center">
              <Skeleton className={`h-3 ${locationWidth}`} />
            </div>
            <div className="flex min-h-5 shrink-0 items-center gap-x-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-8" />
              <Skeleton className="h-3 w-8" />
            </div>
          </div>
        }
      />
    </div>
  );
};
