import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@lootlog/ui/components/alert";
import { Badge } from "@lootlog/ui/components/badge";
import { Card } from "@lootlog/ui/components/card";
import type {
  InfrastructureStatusPayload,
  OverallStatus,
} from "@lootlog/domain/infrastructure-status";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { StatusDiscordButton } from "./status-discord-button";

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

export function StatusOverallCard({
  data,
}: {
  data: InfrastructureStatusPayload;
}) {
  const { t } = useTranslation();

  return (
    <section aria-live="polite">
      <Card className={`gap-0 py-0 ${OVERALL_SURFACE_CLASSES[data.overall]}`}>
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
          <StatusDiscordButton className="self-start sm:shrink-0" />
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
  );
}
