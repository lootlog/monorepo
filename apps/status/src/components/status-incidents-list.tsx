import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@lootlog/ui/components/badge";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import type { StatusIncident } from "@lootlog/domain/infrastructure-status";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const timestampFormatter = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function StatusIncidentsList({
  incidents,
}: {
  incidents: readonly StatusIncident[];
}) {
  const { t } = useTranslation();

  return (
    <section id="incidents" aria-labelledby="incidents-heading">
      <SectionCard>
        <SectionCardHeader
          id="incidents-heading"
          icon={AlertCircle}
          title={t("status.incidents.title")}
          className="px-4 sm:px-5"
        />

        {incidents.length === 0 ? (
          <EmptyState
            compact
            icon={CheckCircle2}
            title={t("status.incidents.emptyTitle")}
            description={t("status.incidents.empty")}
          />
        ) : (
          <ul className="divide-y divide-border">
            {incidents.map((incident) => {
              const isOngoing = incident.resolvedAt === null;

              const affectedNames = incident.affectedServices
                .map((serviceId) => t(`status.services.${serviceId}.name`))
                .join(", ");

              return (
                <li
                  key={incident.id}
                  className="flex flex-col gap-2 px-4 py-4 sm:px-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm leading-5 font-semibold text-foreground">
                      {incident.cause === "server_unreachable"
                        ? t("status.incidents.serverUnreachable")
                        : t("status.incidents.serviceError")}
                    </h3>
                    <Badge
                      variant={isOngoing ? "alert" : "ready"}
                      className="whitespace-nowrap"
                    >
                      {isOngoing
                        ? t("status.incidents.ongoing")
                        : t("status.incidents.resolved")}
                    </Badge>
                  </div>
                  {affectedNames ? (
                    <p className="max-w-[65ch] text-sm leading-5 text-pretty text-muted-foreground">
                      {affectedNames}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-muted-foreground">
                    <span>
                      {t("status.incidents.startedAt", {
                        time: timestampFormatter.format(
                          new Date(incident.startedAt),
                        ),
                      })}
                    </span>
                    {incident.resolvedAt ? (
                      <span>
                        {t("status.incidents.resolvedAt", {
                          time: timestampFormatter.format(
                            new Date(incident.resolvedAt),
                          ),
                        })}
                      </span>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </section>
  );
}
