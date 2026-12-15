import { formatNumber } from "@lootlog/domain/locale";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { RunCounts } from "@/components/common/run-counts";
import { RunShare } from "@/components/common/run-share";
import { SegmentedProgress } from "@/components/common/segmented-progress";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { formatElapsed, useElapsedSeconds } from "@/hooks/use-elapsed-seconds";
import { t } from "@/i18n/messages";
import { BuildPhaseSteps } from "./build-phase-steps";
import { BuildSearchCancelButton } from "./build-search-cancel-button";
import { buildSearchStartTime } from "./build-search-matchup";
import { BuildSearchMatchupTitle } from "./build-search-matchup-title";
import { buildSearchPhaseText } from "./build-search-phase-text";

type BuildSearchProgressProps = {
  entry: Extract<BuildSearchEntry, { status: "running" }>;
  onCancel: () => void;
};

const TITLE_ID = "build-search-progress";

export function BuildSearchProgress({
  entry,
  onCancel,
}: BuildSearchProgressProps) {
  const { progress } = entry;
  const share = progress?.share ?? 0;
  const elapsed = useElapsedSeconds(entry.startedAt);

  const counts = [
    [t("buildFinder.counts.elapsed"), formatElapsed(elapsed)],
    [t("buildFinder.counts.variants"), formatNumber(progress?.variants ?? 0)],
    [
      t("buildFinder.counts.simulations"),
      formatNumber(progress?.simulations ?? 0),
    ],
  ] as const;

  return (
    <SectionCard
      variant="band"
      aria-labelledby={TITLE_ID}
      className="@container"
    >
      <SectionCardHeader
        variant="band"
        id={TITLE_ID}
        title={t("buildFinder.results.running")}
        description={
          <span className="flex flex-col gap-1">
            <span className="text-sm text-foreground">
              <BuildSearchMatchupTitle entry={entry} />
            </span>
            <span>
              {`${t("buildFinder.history.startedAt", {
                time: buildSearchStartTime(entry.startedAt),
              })} · ${entry.summary}`}
            </span>
          </span>
        }
        actions={<BuildSearchCancelButton size="xs" onCancel={onCancel} />}
      />
      <div className="grid gap-x-12 gap-y-8 px-3 pt-6 pb-8 sm:px-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
        <div className="flex min-w-0 flex-col gap-6">
          <RunShare share={share} phase={buildSearchPhaseText(progress)} />
          <SegmentedProgress
            label={t("buildFinder.progress")}
            segmentCount={progress?.stages.length ?? 0}
            share={share}
          />
          <RunCounts counts={counts} />
        </div>
        {progress ? (
          <BuildPhaseSteps stages={progress.stages} stage={progress.stage} />
        ) : null}
      </div>
    </SectionCard>
  );
}
