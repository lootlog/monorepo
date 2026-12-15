import { Link } from "@tanstack/react-router";
import { ChartNoAxesColumnIncreasing, Sparkles } from "lucide-react";
import { formatNumber } from "@lootlog/domain/locale";
import { Button } from "@lootlog/ui/components/button";
import { Progress } from "@lootlog/ui/components/progress";
import { RunToolbar } from "@/components/common/run-toolbar";
import { SwitchRow } from "@/components/common/switch-row";
import { FightConditions } from "@/components/fight/fight-conditions";
import { t } from "@/i18n/messages";
import type { BuildSettings } from "@/lib/build-finder/build-run";
import { BUILD_RUN_OPTIONS } from "@/lib/build-finder/build-search";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { BuildSearchCancelButton } from "./build-search-cancel-button";
import { buildSearchPhaseText } from "./build-search-phase-text";

type BuildSearchToolbarProps = {
  summary: string;
  settings: BuildSettings;
  onSettingsChange: (settings: BuildSettings) => void;
  running: Extract<BuildSearchEntry, { status: "running" }> | undefined;
  notice: string | null;
  onStart: () => void;
  onCancel: () => void;
};

export function BuildSearchToolbar({
  summary,
  settings,
  onSettingsChange,
  running,
  notice,
  onStart,
  onCancel,
}: BuildSearchToolbarProps) {
  const progress = running?.progress ?? null;
  const isRunning = running !== undefined;

  return (
    <RunToolbar
      ariaLabel={t("buildFinder.controls")}
      status={
        running ? (
          <>
            <span>
              {buildSearchPhaseText(progress)}
              {progress ? (
                <span className="tabular-nums">
                  {" "}
                  {t("buildFinder.liveCounts", {
                    variants: formatNumber(progress.variants),
                    simulations: formatNumber(progress.simulations),
                  })}
                </span>
              ) : null}
            </span>
            <Progress
              value={Math.round((progress?.share ?? 0) * 100)}
              aria-label={t("buildFinder.progress")}
              className="max-w-md"
            />
          </>
        ) : (
          (notice ?? <span className="max-sm:line-clamp-2">{summary}</span>)
        )
      }
    >
      <FightConditions
        runOptions={BUILD_RUN_OPTIONS}
        runsLabel={t("buildFinder.runsLabel")}
        runsHint={t("buildFinder.runsHint")}
        conditions={settings}
        onChange={(change) => onSettingsChange({ ...settings, ...change })}
        disabled={isRunning}
      >
        <SwitchRow
          label={t("buildFinder.withoutBlessings")}
          checked={settings.withoutBlessings}
          onChange={(withoutBlessings) =>
            onSettingsChange({ ...settings, withoutBlessings })
          }
          disabled={isRunning}
        />
      </FightConditions>
      {running ? (
        <>
          <Button
            size="sm"
            variant="outline"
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
        <Button
          type="button"
          size="sm"
          disabled={notice !== null}
          onClick={onStart}
        >
          <Sparkles aria-hidden="true" />
          {t("buildFinder.start")}
        </Button>
      )}
    </RunToolbar>
  );
}
