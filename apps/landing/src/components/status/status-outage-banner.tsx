import { AlertTriangle, ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  isOutageStatus,
  resolveInfrastructureStatusOrigin,
} from "@lootlog/domain/infrastructure-status";
import { useInfrastructureStatus } from "@/hooks/use-infrastructure-status";

export function StatusOutageBanner() {
  const { t } = useTranslation();

  const { data } = useInfrastructureStatus();

  if (!data || !isOutageStatus(data.overall)) {
    return null;
  }

  const isMajor = data.overall === "major_outage";
  const statusUrl = resolveInfrastructureStatusOrigin(window.location.hostname);

  return (
    <div
      role="status"
      className={
        isMajor
          ? "border-b border-destructive/30 bg-destructive/15 text-foreground"
          : "border-b border-amber-500/30 bg-amber-500/15 text-foreground"
      }
    >
      <div className="landing-container flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 text-sm">
        <div className="flex min-w-0 items-center gap-2.5">
          <AlertTriangle
            aria-hidden="true"
            className={
              isMajor
                ? "size-4 shrink-0 text-destructive"
                : "size-4 shrink-0 text-amber-400"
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
          className="inline-flex items-center gap-1 font-semibold underline decoration-current/50 underline-offset-4 transition-colors hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {t("landing.status.banner.checkStatus")}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </a>
      </div>
    </div>
  );
}
