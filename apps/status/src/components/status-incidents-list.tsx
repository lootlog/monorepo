import { useTranslation } from "react-i18next";
import type { StatusIncident } from "@lootlog/domain/infrastructure-status";

const timestampFormatter = new Intl.DateTimeFormat("pl-PL", {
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
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="text-base font-bold text-foreground">
        {t("status.incidents.title")}
      </h2>

      {incidents.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("status.incidents.empty")}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {incidents.map((incident) => {
            const isOngoing = incident.resolvedAt === null;

            const affectedNames = incident.affectedServices
              .map((serviceId) => t(`status.services.${serviceId}.name`))
              .join(", ");

            return (
              <li
                key={incident.id}
                className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {incident.cause === "server_unreachable"
                      ? t("status.incidents.serverUnreachable")
                      : t("status.incidents.serviceError")}
                  </span>
                  <span
                    className={
                      isOngoing
                        ? "rounded-full bg-destructive/20 px-2.5 py-0.5 text-xs font-semibold text-red-300"
                        : "rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300"
                    }
                  >
                    {isOngoing
                      ? t("status.incidents.ongoing")
                      : t("status.incidents.resolved")}
                  </span>
                </div>
                {affectedNames ? (
                  <p className="text-sm text-muted-foreground">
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
    </section>
  );
}
