import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import type { OverallStatus } from "@lootlog/domain/infrastructure-status";
import { COMMUNITY_LINKS } from "@lootlog/domain/public-sites";
import { useInfrastructureStatus } from "@/hooks/use-infrastructure-status";
import { StatusIncidentsList } from "./status-incidents-list";
import { StatusServiceRow } from "./status-service-row";
import { StatusUptimeBar } from "./status-uptime-bar";

const OVERALL_SURFACE_CLASSES: Record<OverallStatus, string> = {
  operational: "border-emerald-500/30 bg-emerald-500/10",
  degraded: "border-amber-500/30 bg-amber-500/10",
  partial_outage: "border-amber-500/40 bg-amber-500/15",
  major_outage: "border-destructive/40 bg-destructive/15",
};

const OVERALL_ICON_CLASSES: Record<OverallStatus, string> = {
  operational: "text-emerald-400",
  degraded: "text-amber-400",
  partial_outage: "text-amber-400",
  major_outage: "text-destructive",
};

const updatedAtFormatter = new Intl.DateTimeFormat("pl-PL", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function renderOverallIcon(status: OverallStatus) {
  const className = `size-7 shrink-0 ${OVERALL_ICON_CLASSES[status]}`;

  if (status === "operational") {
    return <CheckCircle2 aria-hidden="true" className={className} />;
  }

  if (status === "major_outage") {
    return <XCircle aria-hidden="true" className={className} />;
  }

  return <AlertTriangle aria-hidden="true" className={className} />;
}

export function StatusPageContent() {
  const { t } = useTranslation();

  const { data, isPending, isFetching, isError, refetch } =
    useInfrastructureStatus();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-5 py-10 sm:px-8 sm:py-14">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            {t("status.heading")}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-muted-foreground">
            {t("status.subtitle")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isFetching}
          onClick={() => void refetch()}
          className="self-start sm:self-auto"
        >
          <RefreshCw
            aria-hidden="true"
            className={`size-4 ${isFetching ? "animate-spin" : ""}`}
          />
          {isFetching ? t("status.refreshing") : t("status.refresh")}
        </Button>
      </header>

      {isPending ? (
        <div className="space-y-6">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      ) : isError || !data ? (
        <section
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/15 p-6"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 size-6 shrink-0 text-destructive"
            />
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {t("status.loadErrorTitle")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("status.loadErrorDescription")}
              </p>
              <a
                href={COMMUNITY_LINKS.discord}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground underline underline-offset-4"
              >
                {t("status.discordUpdates")}
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </a>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section
            aria-live="polite"
            className={`rounded-2xl border p-6 ${OVERALL_SURFACE_CLASSES[data.overall]}`}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3.5">
                {renderOverallIcon(data.overall)}
                <div>
                  <h2 className="text-xl font-bold text-foreground">
                    {t(`status.overall.${data.overall}.title`)}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t(`status.overall.${data.overall}.description`)}
                  </p>
                </div>
              </div>
              <a
                href={COMMUNITY_LINKS.discord}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("status.discordUpdates")}
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </a>
            </div>

            {data.activeIncident ? (
              <div className="mt-4 rounded-xl bg-background/70 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-destructive/20 px-2.5 py-0.5 text-xs font-semibold text-red-300">
                    {t("status.activeIncident.badge")}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {t("status.activeIncident.startedAt", {
                      time: updatedAtFormatter.format(
                        new Date(data.activeIncident.startedAt),
                      ),
                    })}
                  </span>
                </div>
                <p className="mt-2 text-muted-foreground">
                  {data.activeIncident.cause === "server_unreachable"
                    ? t("status.activeIncident.serverUnreachable")
                    : t("status.activeIncident.serviceError")}
                </p>
              </div>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Clock aria-hidden="true" className="size-3.5" />
                {t("status.lastChecked", {
                  time: updatedAtFormatter.format(new Date(data.updatedAt)),
                })}
              </span>
              {data.stale ? (
                <span className="font-medium text-amber-300">
                  {t("status.staleWarning")}
                </span>
              ) : null}
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-base font-bold text-foreground">
                {t("status.servicesSection.title")}
              </h2>
            </div>
            <ul className="divide-y divide-border">
              {data.services.map((service) => (
                <StatusServiceRow key={service.id} service={service} />
              ))}
            </ul>
          </section>

          <StatusUptimeBar history={data.history} />

          <StatusIncidentsList incidents={data.incidents} />
        </>
      )}
    </div>
  );
}
