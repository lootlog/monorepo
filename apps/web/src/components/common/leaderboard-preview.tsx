import { useState, type ComponentProps, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { StatsLeaderboardSection } from "./stats-leaderboard-section";

export const PREVIEW_SIZE = 3;

type LeaderboardPreviewProps = Omit<
  ComponentProps<typeof StatsLeaderboardSection>,
  "children" | "loadingRows"
> & {
  viewerRank?: number;
  children: ReactNode[];
};

export function LeaderboardPreview({
  title,
  viewerRank,
  actions,
  children,
  emptyMessage,
  ...props
}: LeaderboardPreviewProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const Icon = expanded ? ChevronUp : ChevronDown;
  const ownPlace = viewerRank !== undefined && viewerRank > PREVIEW_SIZE;

  const label = ownPlace
    ? `#${viewerRank}`
    : t("kills.preview.top", { count: children.length });

  return (
    <StatsLeaderboardSection
      {...props}
      title={title}
      loadingRows={PREVIEW_SIZE}
      emptyMessage={children.length ? undefined : emptyMessage}
      actions={
        <>
          {children.length > PREVIEW_SIZE && (
            <Button
              data-ranking-toggle
              variant="ghost"
              size="sm"
              aria-expanded={expanded}
              aria-label={t(
                expanded ? "kills.preview.collapse" : "kills.preview.expand",
                {
                  title,
                  label: ownPlace
                    ? t("kills.preview.place", { rank: viewerRank })
                    : label,
                },
              )}
              onClick={(event) => {
                const button = event.currentTarget;
                setExpanded(!expanded);
                requestAnimationFrame(() =>
                  button.scrollIntoView({ block: "nearest" }),
                );
              }}
            >
              {label}
              <Icon aria-hidden />
            </Button>
          )}
          {actions}
        </>
      }
    >
      {expanded ? children : children.slice(0, PREVIEW_SIZE)}
    </StatsLeaderboardSection>
  );
}
