import { Activity, Gauge, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import {
  calculateUptimePercentage,
  type InfrastructureStatusPayload,
} from "@lootlog/domain/infrastructure-status";

const averageLatency = (services: InfrastructureStatusPayload["services"]) => {
  const latencies = services.flatMap((service) =>
    service.status !== "outage" && service.latencyMs !== null
      ? [service.latencyMs]
      : [],
  );

  return latencies.length > 0
    ? Math.round(
        latencies.reduce((sum, latency) => sum + latency, 0) / latencies.length,
      )
    : null;
};

export function StatusMetrics({
  data,
  operationalCount,
}: {
  data: InfrastructureStatusPayload;
  operationalCount: number;
}) {
  const { t } = useTranslation();
  const uptimePercentage = calculateUptimePercentage(data.history);
  const averageLatencyMs = averageLatency(data.services);

  return (
    <StatsTileGrid framed className="sm:grid-cols-3">
      <StatsTile
        icon={Activity}
        label={t("status.metrics.servicesLabel")}
        value={`${operationalCount} / ${data.services.length}`}
        detail={t("status.metrics.servicesDetail")}
      />
      <StatsTile
        icon={ShieldCheck}
        label={t("status.metrics.uptimeLabel")}
        value={
          uptimePercentage !== null
            ? `${uptimePercentage.toFixed(2)}%`
            : t("status.servicesSection.noLatency")
        }
        detail={t("status.metrics.uptimeDetail")}
      />
      <StatsTile
        icon={Gauge}
        label={t("status.metrics.latencyLabel")}
        value={
          averageLatencyMs !== null
            ? t("status.servicesSection.latency", {
                ms: averageLatencyMs,
              })
            : t("status.servicesSection.noLatency")
        }
        detail={t("status.metrics.latencyDetail")}
      />
    </StatsTileGrid>
  );
}
