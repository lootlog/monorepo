import { Link } from "@tanstack/react-router";
import { ChartNoAxesColumnIncreasing, Sparkles } from "lucide-react";
import { formatNumber } from "@lootlog/domain/locale";
import { Button } from "@lootlog/ui/components/button";
import { Progress } from "@lootlog/ui/components/progress";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";
import { BuildSearchCancelButton } from "./build-search-cancel-button";
import { buildSearchPhaseText } from "./build-search-phase-text";

type BuildSearchActionBarProps = {
  summary: string;
  running: Extract<BuildSearchEntry, { status: "running" }> | undefined;
  notice: string | null;
  onStart: () => void;
  onCancel: () => void;
};

export function BuildSearchActionBar({
  summary,
  running,
  notice,
  onStart,
  onCancel,
}: BuildSearchActionBarProps) {
  const progress = running?.progress ?? null;

  return (
    <div className="sticky bottom-(--wiki-dock-height,0px) z-10 flex flex-wrap items-center gap-3 rounded-b-xl border-t border-border/70 bg-card px-4 py-3">
      {running ? (
        <>
          <div className="flex min-w-48 flex-1 flex-col gap-1.5">
            <span aria-live="polite" className="text-xs text-muted-foreground">
              {buildSearchPhaseText(progress)}
            </span>
            <Progress
              value={Math.round((progress?.share ?? 0) * 100)}
              aria-label={t("buildFinder.progress")}
            />
            {progress ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                {t("buildFinder.liveCounts", {
                  variants: formatNumber(progress.variants),
                  simulations: formatNumber(progress.simulations),
                })}
              </span>
            ) : null}
          </div>
          <Button
            size="sm"
            nativeButton={false}
            render={
              <Link
                to="/simulator/build-finder/results/$runId"
                params={{ runId: running.id }}
              />
            }
          >
            <ChartNoAxesColumnIncreasing aria-hidden="true" />
            {t("buildFinder.results.showProgress")}
          </Button>
          <BuildSearchCancelButton onCancel={onCancel} />
        </>
      ) : (
        <>
          <Button
            type="button"
            size="sm"
            disabled={notice !== null}
            onClick={onStart}
          >
            <Sparkles aria-hidden="true" />
            {t("buildFinder.start")}
          </Button>
          <p className="min-w-0 flex-1 text-xs text-pretty text-muted-foreground">
            {notice ?? summary}
          </p>
        </>
      )}
    </div>
  );
}
