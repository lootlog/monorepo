import { Link, type LinkProps } from "@tanstack/react-router";
import { Button } from "@lootlog/ui/components/button";
import { ChevronDown, ChevronUp, ChevronRight } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { LIST_TILE_HOVER_CLASS } from "@lootlog/ui/lib/list-tile";
import { VIEWER_ROW_CLASS } from "@/components/common/viewer-row";
import { cn } from "cn";

type StatsLeaderboardLinkProps = {
  link: LinkProps;
  children: ReactNode;
  className: string;
  contentId: string;
  isViewer: boolean;
  fullList?: boolean;
  detail?: { label: string; content: ReactNode };
};

export function StatsLeaderboardLink({
  link,
  children,
  className,
  contentId,
  isViewer,
  fullList,
  detail,
}: StatsLeaderboardLinkProps) {
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();
  const ToggleIcon = expanded ? ChevronUp : ChevronDown;

  return (
    <>
      <div
        className={cn(
          className,
          "relative",
          LIST_TILE_HOVER_CLASS,
          isViewer && VIEWER_ROW_CLASS,
        )}
      >
        <Link
          {...link}
          aria-labelledby={contentId}
          className="absolute inset-0 focus-ring-inset"
        />
        <span className="pointer-events-none relative flex min-w-0 flex-1">
          {children}
        </span>
        {detail ? (
          <Button
            className="relative -mr-2"
            size="icon-sm"
            variant="ghost"
            aria-expanded={expanded}
            aria-controls={detailId}
            aria-label={detail.label}
            onClick={(event) => {
              const tile = event.currentTarget.closest("li");
              setExpanded(!expanded);
              requestAnimationFrame(() =>
                tile?.scrollIntoView({ block: "nearest" }),
              );
            }}
          >
            <ToggleIcon aria-hidden />
          </Button>
        ) : (
          fullList && (
            <ChevronRight
              className="pointer-events-none -mr-2 size-8 shrink-0 p-2 text-muted-foreground"
              aria-hidden
            />
          )
        )}
      </div>
      {detail && (
        <div id={detailId} hidden={!expanded}>
          {expanded && detail.content}
        </div>
      )}
    </>
  );
}
