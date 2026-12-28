import { LootSurface } from "@/components/common/legendary-loot/loot-surface";
import { StatsLeaderboardLink } from "./stats-leaderboard-link";
import type { LinkProps } from "@tanstack/react-router";
import * as m from "framer-motion/m";
import { StatsLeaderboardValue } from "./stats-leaderboard-value";
import { useId, type ReactNode } from "react";
import { RankBadge } from "@/components/common/rank-badge";
import { RankChangeIndicator } from "@/components/common/rank-change-indicator";
import { LiveRankChange } from "./live-rank-change";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { VIEWER_ROW_CLASS } from "@/components/common/viewer-row";
import { cn } from "cn";
import { formatNumber } from "@lootlog/domain/locale";

type StatsLeaderboardRowProps = {
  rank: number;
  movement?: number | "new";
  legendaryId?: number;
  media?: ReactNode;
  title: ReactNode;
  fullList?: boolean;
  detail?: { label: string; content: ReactNode };
  subtitle?: ReactNode;
  value: number;
  valueDetail?: ReactNode;
  formatValue?: (value: number) => string;
  link?: LinkProps;
  isViewer?: boolean;
  pinned?: boolean;
  live?: boolean;
};

export const StatsLeaderboardRow = ({
  rank,
  movement,
  legendaryId,
  media,
  title,
  fullList,
  detail,
  subtitle,
  value,
  valueDetail,
  formatValue = formatNumber,
  link,
  isViewer = false,
  pinned,
  live,
}: StatsLeaderboardRowProps) => {
  const contentId = useId();

  const textFlow = fullList || valueDetail ? "wrap-anywhere" : "truncate";

  const content = (
    <span
      id={contentId}
      data-slot="rank-content"
      className="flex min-w-0 flex-1 items-center gap-3"
    >
      <RankBadge rank={rank} />
      {media}
      <span data-slot="rank-title" className="flex min-w-0 flex-1 flex-col">
        <span className={cn("text-sm font-medium leading-tight", textFlow)}>
          {title}
        </span>
        {subtitle && (
          <span className={cn("text-xs text-muted-foreground", textFlow)}>
            {subtitle}
          </span>
        )}
      </span>
      {live ? (
        <LiveRankChange rank={rank} />
      ) : (
        movement !== undefined && (
          <span className="inline-flex -mx-1 min-w-9 shrink-0 justify-center">
            <RankChangeIndicator places={movement} />
          </span>
        )
      )}
      <StatsLeaderboardValue
        value={value}
        detail={valueDetail}
        aligned={movement !== undefined}
        live={live}
      >
        {formatValue(value)}
      </StatsLeaderboardValue>
    </span>
  );

  const className = cn(
    "flex min-h-12 min-w-0 items-center py-1.5",
    fullList && "min-h-14 gap-2 py-2",
    LIST_TILE_INSET_CLASS,
  );

  return (
    <m.li
      layout={live && !pinned ? "position" : undefined}
      initial={false}
      data-list-tile
      aria-current={isViewer || undefined}
      className={cn(
        LIST_TILE_RULE_CLASS,
        detail && "scroll-mt-(--filter-bar-height) scroll-mb-15",
        pinned && "sticky bottom-0 z-10 bg-background",
      )}
    >
      {link ? (
        <StatsLeaderboardLink
          link={link}
          className={className}
          contentId={contentId}
          isViewer={isViewer}
          fullList={fullList}
          detail={detail}
        >
          {content}
        </StatsLeaderboardLink>
      ) : (
        <LootSurface
          className={cn(className, isViewer && VIEWER_ROW_CLASS)}
          legendaryId={legendaryId}
          decoration="compact"
        >
          {content}
        </LootSurface>
      )}
    </m.li>
  );
};
