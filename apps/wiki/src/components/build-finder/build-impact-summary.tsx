import { formatNumber } from "@lootlog/domain/locale";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";
import {
  diagnoseImpacts,
  type BuildImpact,
} from "@/lib/build-finder/build-impact";
import { BuildOutcomeRow } from "./build-outcome-row";
import { formatWinRateDelta } from "./build-win-rate-delta";

type BuildImpactSummaryProps = {
  impacts: readonly BuildImpact[];
  runs: number;
};

export function BuildImpactSummary({ impacts, runs }: BuildImpactSummaryProps) {
  const { gain, risk } = diagnoseImpacts(impacts);

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t("buildFinder.impact.title")}</h3>
      <p className="text-xs text-pretty text-muted-foreground">
        {t("buildFinder.impact.method", { runs: formatNumber(runs) })}
      </p>
      {gain ? (
        <p className="text-sm text-pretty">
          {t("buildFinder.impact.gain", {
            part: t(`buildFinder.impact.${gain.part}`),
            delta: formatWinRateDelta(gain.after - gain.before),
          })}
        </p>
      ) : null}
      {risk ? (
        <p className="text-sm text-pretty">
          {t("buildFinder.impact.risk", {
            part: t(`buildFinder.impact.${risk.part}`),
            delta: formatWinRateDelta(risk.after - risk.before),
          })}
        </p>
      ) : null}
      {!gain && !risk ? (
        <p className="text-sm text-pretty">
          {t("buildFinder.impact.unresolved")}
        </p>
      ) : null}
      <ol className="divide-y divide-border">
        {impacts.map(({ part, before, after, gained, lost, withinNoise }) => (
          <li
            key={part}
            className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0"
          >
            <dl className="flex flex-wrap justify-between gap-x-3 gap-y-1 tabular-nums">
              <BuildOutcomeRow
                label={t(`buildFinder.impact.${part}`)}
                before={formatShare(before)}
                after={formatShare(after)}
                isBetter={after > before}
              />
            </dl>
            <p className="text-xs text-muted-foreground tabular-nums">
              {t("buildFinder.impact.pairs", {
                delta: formatWinRateDelta(after - before),
                gained: formatNumber(gained),
                lost: formatNumber(lost),
              })}
              {withinNoise ? " " + t("buildFinder.impact.uncertain") : null}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
