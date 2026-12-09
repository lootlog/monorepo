import { useTranslation } from "react-i18next";
import {
  calculateUptimePercentage,
  type OverallStatus,
  type StatusHistoryBucket,
} from "@lootlog/domain/infrastructure-status";

const BUCKET_BAR_CLASSES: Record<OverallStatus, string> = {
  operational: "bg-emerald-400/85 hover:bg-emerald-400",
  degraded: "bg-amber-400/85 hover:bg-amber-400",
  partial_outage: "bg-amber-500/90 hover:bg-amber-500",
  major_outage: "bg-destructive/90 hover:bg-destructive",
};

const hourFormatter = new Intl.DateTimeFormat("pl-PL", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export function StatusUptimeBar({
  history,
}: {
  history: readonly StatusHistoryBucket[];
}) {
  const { t } = useTranslation();
  const uptimePercentage = calculateUptimePercentage(history);

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold text-foreground">
          {t("status.history.title")}
        </h2>
        <span className="font-mono text-sm font-semibold tabular-nums text-muted-foreground">
          {uptimePercentage !== null
            ? t("status.history.uptime", {
                percentage: uptimePercentage.toFixed(2),
              })
            : t("status.history.noData")}
        </span>
      </div>

      {history.length > 0 ? (
        <>
          <div
            role="list"
            aria-label={t("status.history.title")}
            className="mt-4 flex h-10 items-stretch gap-1"
          >
            {history.map((bucket) => {
              const formattedHour = hourFormatter.format(new Date(bucket.hour));

              const statusTitle = t(
                `status.overall.${bucket.worstStatus}.title`,
              );

              const label = t("status.history.bucketLabel", {
                hour: formattedHour,
                status: statusTitle,
                ok: bucket.operationalChecks,
                total: bucket.checks,
              });

              return (
                <div
                  key={bucket.hour}
                  role="listitem"
                  title={label}
                  aria-label={label}
                  className={`flex-1 rounded-sm transition-colors ${BUCKET_BAR_CLASSES[bucket.worstStatus]}`}
                />
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>{t("status.history.older")}</span>
            <span>{t("status.history.now")}</span>
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("status.history.noData")}
        </p>
      )}
    </section>
  );
}
