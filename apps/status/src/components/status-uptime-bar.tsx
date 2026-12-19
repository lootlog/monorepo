import { BarChart3, Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import {
  calculateUptimePercentage,
  type OverallStatus,
  type StatusHistoryBucket,
} from "@lootlog/domain/infrastructure-status";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const BUCKET_BAR_CLASSES: Record<OverallStatus, string> = {
  operational:
    "bg-signal-ready/80 hover:bg-signal-ready focus-visible:bg-signal-ready",
  degraded:
    "bg-signal-timer/80 hover:bg-signal-timer focus-visible:bg-signal-timer",
  partial_outage:
    "bg-signal-timer/90 hover:bg-signal-timer focus-visible:bg-signal-timer",
  major_outage:
    "bg-signal-alert/85 hover:bg-signal-alert focus-visible:bg-signal-alert",
};

const hourFormatter = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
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
    <section id="uptime" aria-labelledby="uptime-heading">
      <SectionCard>
        <SectionCardHeader
          id="uptime-heading"
          icon={BarChart3}
          title={t("status.history.title")}
          className="px-4 sm:px-5"
          actions={
            uptimePercentage !== null ? (
              <span className="font-mono text-xs font-semibold whitespace-nowrap tabular-nums text-text-supporting">
                {t("status.history.uptime", {
                  percentage: uptimePercentage.toFixed(2),
                })}
              </span>
            ) : null
          }
        />

        {history.length > 0 ? (
          <SectionCardContent className="p-4 sm:p-5">
            <div
              role="list"
              aria-label={t("status.history.title")}
              className="flex h-10 items-stretch gap-1"
            >
              {history.map((bucket) => {
                const formattedHour = hourFormatter.format(
                  new Date(bucket.hour),
                );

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
                    className="flex flex-1"
                  >
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            type="button"
                            aria-label={label}
                            className={`h-full w-full rounded-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card ${BUCKET_BAR_CLASSES[bucket.worstStatus]}`}
                          />
                        }
                      />
                      <TooltipContent side="bottom" sideOffset={8}>
                        <div className="flex flex-col gap-0.5 text-left">
                          <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                            {formattedHour}
                          </span>
                          <span className="font-medium text-foreground">
                            {statusTitle}
                          </span>
                          <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                            {t("status.history.bucketChecks", {
                              ok: bucket.operationalChecks,
                              total: bucket.checks,
                            })}
                          </span>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                );
              })}
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs text-muted-foreground">
              <span>{t("status.history.older")}</span>
              <span>{t("status.history.now")}</span>
            </div>
          </SectionCardContent>
        ) : (
          <EmptyState
            compact
            icon={Clock}
            title={t("status.history.noDataTitle")}
            description={t("status.history.noData")}
          />
        )}
      </SectionCard>
    </section>
  );
}
