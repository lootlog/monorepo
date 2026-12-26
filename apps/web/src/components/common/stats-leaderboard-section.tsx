import { StatisticsQueryState } from "./statistics-query-state";
import { BandSection } from "@lootlog/ui/components/band-section";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { Inbox } from "lucide-react";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import { useId, type ComponentProps, type ReactNode } from "react";

export const LEADERBOARD_SIZE = 10;

type StatsLeaderboardSectionProps = {
  title: string;
  count?: ReactNode;
  description?: string;
  actions?: ReactNode;
  queryState?: Omit<ComponentProps<typeof StatisticsQueryState>, "children">;
  isLoading?: boolean;
  emptyMessage?: string;
  emptyScene?: "battle" | "hunt" | "loot" | "map" | "ranking";
  loadingRows?: number;
  children: ReactNode;
};

export const StatsLeaderboardSection = ({
  title,
  count,
  description,
  actions,
  queryState,
  isLoading = false,
  emptyMessage,
  emptyScene = "ranking",
  loadingRows = LEADERBOARD_SIZE,
  children,
}: StatsLeaderboardSectionProps) => {
  const body = isLoading ? (
    <div aria-busy="true">
      {Array.from({ length: loadingRows }, (_, index) => (
        <div
          key={index}
          className={cn(
            "flex min-h-[49px] items-center gap-3 py-1.5",
            LIST_TILE_RULE_CLASS,
            LIST_TILE_INSET_CLASS,
          )}
        >
          <Skeleton className="size-6 shrink-0 rounded-md" />
          <Skeleton className="h-3.5 w-32 max-w-1/2" />
          <Skeleton className="ml-auto h-3.5 w-10 shrink-0" />
        </div>
      ))}
    </div>
  ) : emptyMessage ? (
    <EmptyState
      scene={emptyScene}
      icon={Inbox}
      title={emptyMessage}
      compact
      className="min-h-40"
    />
  ) : (
    <ol>{children}</ol>
  );

  return (
    <BandSection
      id={useId()}
      title={title}
      count={count}
      description={description}
      trailing={actions}
      tiled
    >
      {queryState ? (
        <StatisticsQueryState {...queryState}>{body}</StatisticsQueryState>
      ) : (
        body
      )}
    </BandSection>
  );
};
