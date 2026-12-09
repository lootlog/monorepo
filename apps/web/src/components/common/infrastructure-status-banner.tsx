import { AlertTriangle, ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import {
  isOutageStatus,
  resolveInfrastructureStatusOrigin,
} from "@lootlog/domain/infrastructure-status";
import { useInfrastructureStatus } from "@/hooks/use-infrastructure-status";

export const InfrastructureStatusBanner = () => {
  const { t } = useTranslation();
  const { data } = useInfrastructureStatus();

  if (!data || !isOutageStatus(data.overall)) {
    return null;
  }

  const isMajor = data.overall === "major_outage";
  const statusUrl = resolveInfrastructureStatusOrigin(window.location.hostname);

  return (
    <section
      role="status"
      aria-live="polite"
      className={
        isMajor
          ? "shrink-0 border-b border-destructive/30 bg-destructive/15 text-foreground"
          : "shrink-0 border-b border-amber-500/30 bg-amber-500/15 text-foreground"
      }
    >
      <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2 text-sm sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <AlertTriangle
            aria-hidden="true"
            className={
              isMajor
                ? "size-4 shrink-0 text-destructive"
                : "size-4 shrink-0 text-amber-500"
            }
          />
          <span className="font-medium">
            {isMajor
              ? t("layout.statusBanner.majorOutage")
              : t("layout.statusBanner.partialOutage")}
          </span>
        </div>
        <Button
          size="sm"
          variant="outline"
          nativeButton={false}
          render={
            <a href={statusUrl} target="_blank" rel="noopener noreferrer" />
          }
          className="h-7 px-2.5 text-xs"
        >
          {t("layout.statusBanner.checkStatus")}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
          <span className="sr-only">{t("ui.externalLink.newTab")}</span>
        </Button>
      </div>
    </section>
  );
};
