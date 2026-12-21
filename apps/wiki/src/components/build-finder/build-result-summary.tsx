import { Link } from "@tanstack/react-router";
import { Check, Swords, Undo2 } from "lucide-react";
import { formatNumber, PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { buildResultValues } from "./build-result-values";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";
import { scoreLead } from "@/lib/fight/fight-run";
import { CONFIDENCE_Z } from "@/lib/fight/fight-summary";
import { BuildImpactSummary } from "./build-impact-summary";
import { BuildOutcomeRow } from "./build-outcome-row";
import { formatClockTime } from "@/lib/clock-time";
import { BuildSearchMatchupTitle } from "./build-search-matchup-title";
import { BuildWinRateBars } from "./build-win-rate-bars";

type BuildResultSummaryProps = {
  entry: Extract<BuildSearchEntry, { status: "done" }>;
  isStale: boolean;
  onApply: () => void;
  onUndo: () => void;
};

const TITLE_ID = "build-result-summary";

const NOTE = "text-xs text-pretty text-muted-foreground";

export function BuildResultSummary({
  entry,
  isStale,
  onApply,
  onUndo,
}: BuildResultSummaryProps) {
  const { side, isApplied } = entry;
  const { proposal } = entry.run;
  const { current, proposed, improves, sparring } = proposal;

  const generated = entry.run.generated === true;
  const showProposal = improves || generated;

  const values = buildResultValues(generated, showProposal);
  const compare = improves && !generated;

  const isWithinNoise =
    compare && Math.abs(scoreLead(proposed, current)) < CONFIDENCE_Z;

  const actions = !showProposal ? null : isApplied ? (
    <>
      <span className="flex items-center gap-1.5 text-xs text-signal-ready">
        <Check aria-hidden="true" className="size-3.5" />
        {t(`buildFinder.applied.${side}`)}
      </span>
      <Button type="button" size="sm" variant="outline" onClick={onUndo}>
        <Undo2 aria-hidden="true" />
        {t("buildFinder.undoApply")}
      </Button>
      <Button size="sm" nativeButton={false} render={<Link to="/simulator" />}>
        <Swords aria-hidden="true" />
        {t("buildFinder.openFight")}
      </Button>
    </>
  ) : (
    <Button type="button" size="sm" onClick={onApply}>
      {t(generated ? "buildFinder.replace" : "buildFinder.apply")}
    </Button>
  );

  return (
    <SectionCard
      variant="band"
      aria-labelledby={TITLE_ID}
      className="@container"
    >
      <SectionCardHeader
        variant="band"
        id={TITLE_ID}
        title={t(`buildFinder.resultTitle.${side}`)}
        description={
          <span className="flex flex-col gap-1">
            <span className="text-sm text-foreground">
              <BuildSearchMatchupTitle entry={entry} />
            </span>
            <span>
              {`${t("buildFinder.history.startedAt", {
                time: formatClockTime(entry.startedAt),
              })} · ${entry.summary}`}
            </span>
          </span>
        }
        actions={actions}
      />
      <div className="grid gap-x-10 gap-y-5 px-3 py-4 sm:px-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium text-muted-foreground">
            {t(`buildFinder.outcomes.${side}.winRate`)}
          </p>
          <BuildWinRateBars
            runs={proposal.runs}
            before={generated ? proposed.winRate : current.winRate}
            generated={generated}
            after={compare ? proposed.winRate : null}
          />
          {entry.settings.startFromScratch ? (
            <p className={NOTE}>{t("buildFinder.impact.scratch")}</p>
          ) : null}
          {showProposal && proposal.impacts?.length ? (
            <BuildImpactSummary
              impacts={proposal.impacts}
              runs={proposal.runs}
            />
          ) : null}
          {improves ? null : (
            <p className="text-pretty">
              {t(
                entry.run.generated
                  ? "buildFinder.impact.noAdvantage"
                  : "buildFinder.noBetter",
              )}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 tabular-nums">
            <BuildOutcomeRow
              label={t(`buildFinder.outcomes.${side}.margin`)}
              {...values(current.margin, proposed.margin)}
            />
            {sparring ? (
              <BuildOutcomeRow
                label={t(`buildFinder.outcomes.${side}.sparring`)}
                {...values(sparring.current.winRate, sparring.proposed.winRate)}
              />
            ) : null}
          </dl>
          <p className={NOTE}>
            {t("buildFinder.outcomeMargin", {
              runs: formatNumber(proposal.runs),
            })}
            {isWithinNoise ? ` ${t("buildFinder.outcomeWithinNoise")}` : null}
          </p>
          {sparring ? (
            <p className={NOTE}>
              {t(`buildFinder.sparringNote.${side}`, {
                boost: sparring.boost.toLocaleString(PRODUCT_LOCALE, {
                  maximumFractionDigits: 1,
                }),
              })}
            </p>
          ) : null}
          {isStale ? (
            <p className="text-xs text-pretty text-signal-timer">
              {t("buildFinder.history.stale")}
            </p>
          ) : null}
        </div>
      </div>
    </SectionCard>
  );
}
