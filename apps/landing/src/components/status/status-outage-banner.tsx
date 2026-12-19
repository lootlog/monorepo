import { AlertTriangle, ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  infrastructureStatusQuery,
  isOutageStatus,
  resolveInfrastructureStatusOrigin,
} from "@lootlog/domain/infrastructure-status";
import { useQuery } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";

export function StatusOutageBanner() {
  const { t } = useTranslation();

  const isHydrated = useHydrated();

  const statusUrl =
    typeof window === "undefined"
      ? undefined
      : resolveInfrastructureStatusOrigin(window.location.hostname);

  const { data } = useQuery({
    ...infrastructureStatusQuery(statusUrl),
    enabled: isHydrated,
  });

  if (!data || !isOutageStatus(data.overall)) {
    return null;
  }

  const isMajor = data.overall === "major_outage";

  return (
    <div
      role="status"
      className={
        isMajor
          ? "border-b border-destructive/30 bg-destructive/15 text-foreground"
          : "border-b border-signal-timer/30 bg-signal-timer/15 text-foreground"
      }
    >
      <div className="landing-container flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 text-sm">
        <div className="flex min-w-0 items-center gap-2.5">
          <AlertTriangle
            aria-hidden="true"
            className={
              isMajor
                ? "size-4 shrink-0 text-destructive"
                : "size-4 shrink-0 text-signal-timer"
            }
          />
          <span className="font-medium">
            {isMajor
              ? t("landing.status.banner.majorOutage")
              : t("landing.status.banner.partialOutage")}
          </span>
        </div>
        <a
          href={statusUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold underline decoration-current/50 underline-offset-4 transition-colors hover:decoration-current focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {t("landing.status.banner.checkStatus")}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </a>
      </div>
    </div>
  );
}
