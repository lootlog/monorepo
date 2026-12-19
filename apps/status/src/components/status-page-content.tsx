import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Gauge,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@lootlog/ui/components/alert";
import { Badge, type BadgeProps } from "@lootlog/ui/components/badge";
import { Button } from "@lootlog/ui/components/button";
import { Card } from "@lootlog/ui/components/card";
import { DiscordIcon } from "@lootlog/ui/components/discord-icon";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import {
  calculateUptimePercentage,
  infrastructureStatusQuery,
  type OverallStatus,
} from "@lootlog/domain/infrastructure-status";
import { COMMUNITY_LINKS } from "@lootlog/domain/public-sites";
import { StatusIncidentsList } from "./status-incidents-list";
import { StatusServiceRow } from "./status-service-row";
import { StatusUptimeBar } from "./status-uptime-bar";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const OVERALL_SURFACE_CLASSES: Record<OverallStatus, string> = {
  operational: "border-signal-ready/30 bg-signal-ready/8",
  degraded: "border-signal-timer/30 bg-signal-timer/8",
  partial_outage: "border-signal-timer/40 bg-signal-timer/10",
  major_outage: "border-signal-alert/40 bg-signal-alert/10",
};

const OVERALL_ICON_BOX_CLASSES: Record<OverallStatus, string> = {
  operational: "bg-signal-ready/15 text-signal-ready",
  degraded: "bg-signal-timer/15 text-signal-timer",
  partial_outage: "bg-signal-timer/15 text-signal-timer",
  major_outage: "bg-signal-alert/15 text-signal-alert",
};

const OVERALL_BADGE_VARIANTS: Record<
  OverallStatus,
  NonNullable<BadgeProps["variant"]>
> = {
  operational: "ready",
  degraded: "timer",
  partial_outage: "timer",
  major_outage: "alert",
};

const updatedAtFormatter = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function renderOverallIcon(status: OverallStatus) {
  const icon =
    status === "operational" ? (
      <CheckCircle2 aria-hidden="true" className="size-5" />
    ) : status === "major_outage" ? (
      <XCircle aria-hidden="true" className="size-5" />
    ) : (
      <AlertTriangle aria-hidden="true" className="size-5" />
    );

  return (
    <div
      className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${OVERALL_ICON_BOX_CLASSES[status]}`}
    >
      {icon}
    </div>
  );
}

export function StatusPageContent() {
  const { t } = useTranslation();

  const { data, isPending, isFetching, isError, refetch } = useQuery(
    infrastructureStatusQuery(),
  );

  const operationalCount = data
    ? data.services.filter((service) => service.status === "operational").length
    : 0;

  const uptimePercentage = data
    ? calculateUptimePercentage(data.history)
    : null;

  const latencies = data
    ? data.services.flatMap((service) =>
        service.status !== "outage" && service.latencyMs !== null
          ? [service.latencyMs]
          : [],
      )
    : [];

  const averageLatencyMs =
    latencies.length > 0
      ? Math.round(
          latencies.reduce((sum, latency) => sum + latency, 0) /
            latencies.length,
        )
      : null;

  return (
    <div className="status-container flex flex-col gap-6 py-8 md:gap-8 md:py-12">
      <PortalPageHeader
        title={t("status.heading")}
        description={t("status.subtitle")}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={isFetching}
            icon={<RefreshCw />}
            onClick={() => void refetch()}
          >
            {isFetching ? t("status.refreshing") : t("status.refresh")}
          </Button>
        }
      />

      {isPending ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : isError || !data ? (
        <Alert variant="alert" className="gap-y-2 p-5">
          <AlertTriangle aria-hidden="true" className="size-5" />
          <AlertTitle className="text-base font-semibold text-foreground">
            {t("status.loadErrorTitle")}
          </AlertTitle>
          <AlertDescription>
            <p className="max-w-[65ch] text-sm leading-6 text-muted-foreground">
              {t("status.loadErrorDescription")}
            </p>
          </AlertDescription>
          <div className="col-start-2 mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={isFetching}
              icon={<RefreshCw />}
              onClick={() => void refetch()}
            >
              {t("status.retry")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={
                <a
                  href={COMMUNITY_LINKS.discord}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <DiscordIcon className="size-4" />
                  {t("status.discordUpdates")}
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </a>
              }
            />
          </div>
        </Alert>
      ) : (
        <>
          <section aria-live="polite">
            <Card
              className={`gap-0 py-0 ${OVERALL_SURFACE_CLASSES[data.overall]}`}
            >
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                <div className="flex min-w-0 items-start gap-3.5">
                  {renderOverallIcon(data.overall)}
                  <div className="min-w-0">
                    <h2 className="text-lg leading-snug font-semibold tracking-[-0.02em] text-balance text-foreground sm:text-xl">
                      {t(`status.overall.${data.overall}.title`)}
                    </h2>
                    <p className="mt-1 max-w-[65ch] text-sm leading-6 text-pretty text-muted-foreground">
                      {t(`status.overall.${data.overall}.description`)}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  className="self-start sm:shrink-0"
                  render={
                    <a
                      href={COMMUNITY_LINKS.discord}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <DiscordIcon className="size-4" />
                      {t("status.discordUpdates")}
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </a>
                  }
                />
              </div>

              {data.activeIncident ? (
                <div className="px-5 pb-5 sm:px-6">
                  <Alert variant="alert" className="bg-background/70 p-4">
                    <AlertTriangle aria-hidden="true" className="size-4" />
                    <AlertTitle className="flex flex-wrap items-center gap-2">
                      <Badge variant="alert" size="sm">
                        {t("status.activeIncident.badge")}
                      </Badge>
                      <span className="font-mono text-xs font-normal tabular-nums text-muted-foreground">
                        {t("status.activeIncident.startedAt", {
                          time: updatedAtFormatter.format(
                            new Date(data.activeIncident.startedAt),
                          ),
                        })}
                      </span>
                    </AlertTitle>
                    <AlertDescription className="mt-1 text-sm leading-6">
                      {data.activeIncident.cause === "server_unreachable"
                        ? t("status.activeIncident.serverUnreachable")
                        : t("status.activeIncident.serviceError")}
                    </AlertDescription>
                  </Alert>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-border/70 px-5 py-3 text-xs text-muted-foreground sm:px-6">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Clock aria-hidden="true" className="size-3.5" />
                  {t("status.lastChecked", {
                    time: updatedAtFormatter.format(new Date(data.updatedAt)),
                  })}
                </span>
                {data.stale ? (
                  <Badge variant="timer" size="sm">
                    {t("status.staleWarning")}
                  </Badge>
                ) : null}
              </div>
            </Card>
          </section>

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

          <StatusUptimeBar history={data.history} />

          <StatusIncidentsList incidents={data.incidents} />
        </>
      )}
    </div>
  );
}
