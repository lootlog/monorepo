import { Server } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge, type BadgeProps } from "@lootlog/ui/components/badge";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import type {
  InfrastructureStatusPayload,
  OverallStatus,
} from "@lootlog/domain/infrastructure-status";
import { StatusServiceRow } from "./status-service-row";

const OVERALL_BADGE_VARIANTS: Record<
  OverallStatus,
  NonNullable<BadgeProps["variant"]>
> = {
  operational: "ready",
  degraded: "timer",
  partial_outage: "timer",
  major_outage: "alert",
};

export function StatusServicesSection({
  data,
  operationalCount,
}: {
  data: InfrastructureStatusPayload;
  operationalCount: number;
}) {
  const { t } = useTranslation();

  return (
    <section id="services" aria-labelledby="services-heading">
      <SectionCard>
        <SectionCardHeader
          id="services-heading"
          icon={Server}
          title={t("status.servicesSection.title")}
          className="px-4 sm:px-5"
          actions={
            <Badge
              variant={OVERALL_BADGE_VARIANTS[data.overall]}
              className="font-mono whitespace-nowrap tabular-nums"
            >
              {t("status.servicesSection.summary", {
                operational: operationalCount,
                total: data.services.length,
              })}
            </Badge>
          }
        />
        <ul className="divide-y divide-border">
          {data.services.map((service) => (
            <StatusServiceRow key={service.id} service={service} />
          ))}
        </ul>
      </SectionCard>
    </section>
  );
}
