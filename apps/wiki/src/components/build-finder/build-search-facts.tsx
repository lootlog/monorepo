import { formatDecimal, formatNumber } from "@lootlog/domain/locale";
import { t } from "@/i18n/messages";
import type { BuildRun } from "@/lib/build-finder/build-run";

type BuildSearchFactsProps = {
  run: BuildRun;
};

export function BuildSearchFacts({ run }: BuildSearchFactsProps) {
  const { facts, runs } = run.proposal;

  const counts = (
    [
      "catalogItems",
      "itemBuilds",
      "craftedBuilds",
      "skillBuilds",
      "tacticVariants",
      "rematches",
      "droppedChanges",
      "simulations",
    ] as const
  ).filter((id) => facts[id] > 0);

  return (
    <div className="flex flex-col gap-2">
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-xs tabular-nums @xl:grid-cols-[auto_1fr]">
        {counts.map((id) => (
          <div key={id} className="contents">
            <dt className="text-muted-foreground">
              {t(`buildFinder.facts.${id}`)}
            </dt>
            <dd>{formatNumber(facts[id])}</dd>
          </div>
        ))}
        <dt className="text-muted-foreground">{t("buildFinder.facts.time")}</dt>
        <dd>
          {t("buildFinder.facts.timeValue", {
            seconds: formatNumber(Math.max(1, Math.round(run.seconds))),
            perSecond: formatNumber(
              Math.round(facts.simulations / Math.max(run.seconds, 0.001)),
            ),
            workers: run.workers,
          })}
        </dd>
        {run.timing && (
          <>
            <dt className="text-muted-foreground">
              {t("buildFinder.facts.poolTime")}
            </dt>
            <dd>{formatDecimal(run.timing.pool)} s</dd>
            <dt className="text-muted-foreground">
              {t("buildFinder.facts.workerTime")}
            </dt>
            <dd>{formatDecimal(run.timing.workers)} s</dd>
          </>
        )}
      </dl>
      {facts.unwearableItems > 0 ? (
        <p className="text-xs text-pretty text-muted-foreground">
          {t("buildFinder.facts.unwearable", {
            count: facts.unwearableItems,
          })}
        </p>
      ) : null}
      {facts.skippedItems > 0 ? (
        <p className="text-xs text-pretty text-muted-foreground">
          {t("buildFinder.facts.skipped", { count: facts.skippedItems })}
        </p>
      ) : null}
      <p className="text-xs text-pretty text-muted-foreground">
        {t("buildFinder.facts.confirmed", { runs: formatNumber(runs) })}
      </p>
    </div>
  );
}
