import { Sparkles, Square } from "lucide-react";
import { formatNumber } from "@lootlog/domain/locale";
import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { Progress } from "@lootlog/ui/components/progress";
import { t } from "@/i18n/messages";
import type { BuildRunProgress } from "@/lib/build-finder/build-run";

type BuildSearchActionBarProps = {
  summary: string;
  progress: BuildRunProgress | null;
  isRunning: boolean;
  notice: string | null;
  onStart: () => void;
  onCancel: () => void;
};

export function BuildSearchActionBar({
  summary,
  progress,
  isRunning,
  notice,
  onStart,
  onCancel,
}: BuildSearchActionBarProps) {
  return (
    <div className="sticky bottom-(--wiki-dock-height,0px) z-10 flex flex-wrap items-center gap-3 rounded-b-xl border-t border-border/70 bg-card px-4 py-3">
      {isRunning ? (
        <>
          <div className="flex min-w-48 flex-1 flex-col gap-1.5">
            <span aria-live="polite" className="text-xs text-muted-foreground">
              {progress === null
                ? t("buildFinder.phases.pool")
                : progress.isLearning
                  ? t("fightPage.learning")
                  : t(`buildFinder.phases.${progress.phase}`)}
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
          <ConfirmDialog
            trigger={
              <Button type="button" size="sm" variant="outline">
                <Square aria-hidden="true" />
                {t("fightPage.cancel")}
              </Button>
            }
            title={t("buildFinder.cancelConfirm.title")}
            description={t("buildFinder.cancelConfirm.description")}
            confirmButtonLabel={t("buildFinder.cancelConfirm.confirm")}
            cancelButtonLabel={t("buildFinder.cancelConfirm.keep")}
            onConfirm={onCancel}
          />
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
