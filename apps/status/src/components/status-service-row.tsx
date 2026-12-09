import { useTranslation } from "react-i18next";
import type {
  ServiceStatus,
  ServiceStatusSnapshot,
} from "@lootlog/domain/infrastructure-status";

const STATUS_DOT_CLASSES: Record<ServiceStatus, string> = {
  operational: "bg-emerald-400",
  degraded: "bg-amber-400",
  outage: "bg-destructive",
};

const STATUS_BADGE_CLASSES: Record<ServiceStatus, string> = {
  operational: "bg-emerald-500/15 text-emerald-300",
  degraded: "bg-amber-500/15 text-amber-300",
  outage: "bg-destructive/20 text-red-300",
};

export function StatusServiceRow({
  service,
}: {
  service: ServiceStatusSnapshot;
}) {
  const { t } = useTranslation();

  return (
    <li className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`size-2.5 shrink-0 rounded-full ${STATUS_DOT_CLASSES[service.status]}`}
          />
          <span className="font-semibold text-foreground">
            {t(`status.services.${service.id}.name`)}
          </span>
        </div>
        <p className="mt-0.5 pl-5 text-sm text-muted-foreground">
          {t(`status.services.${service.id}.description`)}
        </p>
      </div>
      <div className="flex items-center gap-3 pl-5 sm:shrink-0 sm:pl-0">
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {service.latencyMs !== null && service.status !== "outage"
            ? t("status.servicesSection.latency", {
                ms: service.latencyMs,
              })
            : t("status.servicesSection.noLatency")}
        </span>
        <span
          className={`inline-flex min-w-20 items-center justify-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE_CLASSES[service.status]}`}
        >
          {t(`status.serviceStatus.${service.status}`)}
        </span>
      </div>
    </li>
  );
}
