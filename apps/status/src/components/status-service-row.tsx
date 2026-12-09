import { useTranslation } from "react-i18next";
import { Badge, type BadgeProps } from "@lootlog/ui/components/badge";
import type {
  ServiceStatus,
  ServiceStatusSnapshot,
} from "@lootlog/domain/infrastructure-status";

const STATUS_DOT_CLASSES: Record<ServiceStatus, string> = {
  operational: "bg-signal-ready",
  degraded: "bg-signal-timer",
  outage: "bg-signal-alert",
};

const STATUS_BADGE_VARIANTS: Record<
  ServiceStatus,
  NonNullable<BadgeProps["variant"]>
> = {
  operational: "ready",
  degraded: "timer",
  outage: "alert",
};

export function StatusServiceRow({
  service,
}: {
  service: ServiceStatusSnapshot;
}) {
  const { t } = useTranslation();

  return (
    <li className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-accent/25 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`size-2 shrink-0 rounded-full ${STATUS_DOT_CLASSES[service.status]}`}
          />
          <span className="text-sm leading-5 font-semibold text-foreground">
            {t(`status.services.${service.id}.name`)}
          </span>
        </div>
        <p className="mt-0.5 ps-4.5 text-sm leading-5 text-pretty text-muted-foreground">
          {t(`status.services.${service.id}.description`)}
        </p>
      </div>
      <div className="flex items-center gap-3 ps-4.5 sm:shrink-0 sm:ps-0">
        <span className="font-mono text-xs whitespace-nowrap tabular-nums text-text-supporting">
          {service.latencyMs !== null && service.status !== "outage"
            ? t("status.servicesSection.latency", {
                ms: service.latencyMs,
              })
            : t("status.servicesSection.noLatency")}
        </span>
        <Badge
          variant={STATUS_BADGE_VARIANTS[service.status]}
          className="min-w-20 justify-center whitespace-nowrap"
        >
          {t(`status.serviceStatus.${service.status}`)}
        </Badge>
      </div>
    </li>
  );
}
