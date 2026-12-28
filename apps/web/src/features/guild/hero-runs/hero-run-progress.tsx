import type { HeroRunResponseDto } from "@lootlog/client/main";
import { countVisitedMaps } from "@lootlog/domain/hero-runs";
import { Progress } from "@lootlog/ui/components/progress";
import { HeroRunDetailsTrigger } from "./hero-run-details-trigger";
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

  const label = (
    <span className="shrink-0 font-semibold text-foreground tabular-nums">
      {progress}
    </span>
  );

  if (!run.maps.length) return label;

  return (
    <div className="flex items-center gap-3">
      <HeroRunDetailsTrigger label={label} heroName={run.hero.name} />
      {running && (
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
