import { formatNumber } from "@lootlog/domain/locale";
import { SectionCard } from "@lootlog/ui/components/section-card";
import type { BuildSearchEntry } from "@/contexts/build-search-context";
import { formatElapsed, useElapsedSeconds } from "@/hooks/use-elapsed-seconds";
import { t } from "@/i18n/messages";
import { BuildPhaseSteps } from "./build-phase-steps";
import { BuildProgressOrb } from "./build-progress-orb";
import { BuildSearchMatchupTitle } from "./build-search-matchup-title";
import { BuildSearchCancelButton } from "./build-search-cancel-button";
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
  const percent = Math.round((progress?.share ?? 0) * 100);
  const elapsed = useElapsedSeconds(entry.startedAt);

  const counts = [
    ["variants", progress?.variants ?? 0],
    ["simulations", progress?.simulations ?? 0],
  ] as const;

  return (
    <SectionCard
      aria-labelledby={TITLE_ID}
      className="relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_0%,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_60%)]"
      />
      <div className="relative grid items-center gap-x-10 gap-y-6 p-6 md:grid-cols-[auto_minmax(0,1fr)]">
        <div
          role="progressbar"
          aria-label={t("buildFinder.progress")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="justify-self-center"
        >
          <BuildProgressOrb percent={percent}>
            <span className="text-5xl leading-none font-semibold tabular-nums">
              {percent}
              <span className="text-2xl text-muted-foreground">%</span>
            </span>
            <span className="mt-2 text-xs text-muted-foreground tabular-nums">
              {t("buildFinder.results.elapsed", {
                time: formatElapsed(elapsed),
              })}
            </span>
          </BuildProgressOrb>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium tracking-wide text-primary uppercase">
              {t("buildFinder.results.running")}
            </p>
            <h2
              id={TITLE_ID}
              aria-live="polite"
              className="text-xl font-semibold text-pretty"
            >
              {buildSearchPhaseText(progress)}
            </h2>
            <p className="text-sm">
              <BuildSearchMatchupTitle entry={entry} />
            </p>
            <p className="text-sm text-pretty text-muted-foreground">
              {entry.summary}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            {counts.map(([id, value]) => (
              <div key={id} className="rounded-lg bg-muted/40 px-3 py-2.5">
                <dt className="text-xs text-muted-foreground">
                  {t(`buildFinder.counts.${id}`)}
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {formatNumber(value)}
                </dd>
              </div>
            ))}
          </dl>
          {progress ? (
            <BuildPhaseSteps
              phases={progress.phases}
              current={progress.phase}
            />
          ) : null}
          <div>
            <BuildSearchCancelButton onCancel={onCancel} />
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
