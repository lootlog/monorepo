import type { HeroRunResponseDto } from "@lootlog/client/main";
import { countVisitedMaps } from "@lootlog/domain/hero-runs";
import { Progress } from "@lootlog/ui/components/progress";
import { useTranslation } from "react-i18next";

export function HeroRunProgress({
  run,
  running,
}: {
  run: HeroRunResponseDto;
  running: boolean;
}) {
  const { t } = useTranslation();
  const checked = countVisitedMaps(run);
  const progress = t("heroRuns.progress", { checked, total: run.maps.length });

  return (
    <div className="flex items-center gap-3">
      <span className="shrink-0 font-semibold text-foreground tabular-nums">
        {progress}
      </span>
      {running && run.maps.length > 0 && (
        <Progress
          className="min-w-0 flex-1"
          aria-label={progress}
          value={checked}
          max={run.maps.length}
        />
      )}
    </div>
  );
}
