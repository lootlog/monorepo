import { cn } from "cn";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { Minus, TrendingUp, TriangleAlert } from "lucide-react";
import { LiveDot } from "@/components/common/live-dot";
import { formatShare } from "@/components/fight/fight-stat-rows";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";

export function BuildSearchHeadline({ entry }: { entry: BuildSearchEntry }) {
  if (entry.status === "running")
    return (
      <>
        <LiveDot />
        <span>{t("buildFinder.results.running")}</span>
        <span className="ml-auto text-primary tabular-nums">
          {Math.round((entry.progress?.share ?? 0) * 100)}%
        </span>
      </>
    );

  if (entry.status === "failed")
    return (
      <>
        <TriangleAlert
          aria-hidden="true"
          className="size-4 text-signal-alert"
        />
        <span>
          {entry.reason === "noItems"
            ? t("buildFinder.results.noItems")
            : t("buildFinder.results.failed")}
        </span>
      </>
    );

  const { current, proposed, improves } = entry.run.proposal;

  if (entry.run.generated)
    return (
      <span className="tabular-nums">
        {t("buildFinder.impact.generated", {
          share: formatShare(proposed.winRate),
        })}
      </span>
    );

  return improves ? (
    <>
      <TrendingUp
        aria-hidden="true"
        className={cn("size-4", BATTLE_TEXT_COLORS.result.won)}
      />
      <span className="tabular-nums">
        <span className="text-muted-foreground">
          {formatShare(current.winRate)}
        </span>
        {" → "}
        <span className={BATTLE_TEXT_COLORS.result.won}>
          {formatShare(proposed.winRate)}
        </span>
      </span>
    </>
  ) : (
    <>
      <Minus aria-hidden="true" className="size-4 text-muted-foreground" />
      <span>{t("buildFinder.results.noBetter")}</span>
      <span className="ml-auto text-muted-foreground tabular-nums">
        {formatShare(current.winRate)}
      </span>
    </>
  );
}
