import { BandSection } from "@lootlog/ui/components/band-section";
import { DetailField } from "@/components/common/detail-field";
import { CooldownAnnouncement } from "@/components/common/cooldown-announcement";
import { RefreshCooldown } from "@/components/common/refresh-cooldown";
import type { useGuildDiscordSync } from "@/hooks/api/use-guild-discord-sync";
import { Badge } from "@lootlog/ui/components/badge";
import { Button } from "@lootlog/ui/components/button";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";

const statusVariants = {
  SYNCED: "ready",
  SYNCING: "tinted",
  STALE: "timer",
  FAILED: "alert",
  NOT_FOUND: "alert",
  UNKNOWN: "outline",
} as const;

type InfoSyncSectionProps = {
  sync: ReturnType<typeof useGuildDiscordSync>;
  channelCount: number;
  selectableChannelCount: number;
};

export const InfoSyncSection = ({
  sync,
  channelCount,
  selectableChannelCount,
}: InfoSyncSectionProps) => {
  const { t } = useTranslation();

  const {
    guildId,
    query,
    isRefreshing,
    isRefreshError,
    refreshCooldown,
    permissionStatus,
    refresh,
  } = sync;

  const { data } = query;
  const hasRequiredPermissions = permissionStatus === "ok";
  let status: keyof typeof statusVariants = data?.status ?? "UNKNOWN";

  if (query.isError || isRefreshError) status = "FAILED";

  if (isRefreshing) status = "SYNCING";

  return (
    <BandSection
      id="guild-info-sync"
      title={t("settings.guildInfo.syncStatus")}
      trailing={
        <>
          <CooldownAnnouncement countdown={refreshCooldown} />
          {hasRequiredPermissions && refreshCooldown.isExpired ? (
            <Button
              size="sm"
              variant="outline"
              onClick={refresh}
              disabled={!guildId || query.isFetching}
              loading={isRefreshing}
              icon={<RefreshCw />}
            >
              <span className="max-[23rem]:sr-only">
                {t("settings.guildInfo.refresh")}
              </span>
            </Button>
          ) : null}
        </>
      }
    >
      <dl className="-my-2.5 divide-y divide-border/60 tabular-nums">
        <DetailField label={t("settings.guildInfo.fields.status")}>
          <Badge variant={statusVariants[status]}>
            {t(`settings.guildInfo.statuses.${status}`)}
          </Badge>
        </DetailField>
        <DetailField label={t("settings.guildInfo.fields.channels")}>
          {data
            ? t("settings.guildInfo.channelCounts", {
                total: channelCount,
                selectable: selectableChannelCount,
              })
            : t("settings.guildInfo.notAvailable")}
        </DetailField>
      </dl>
      {hasRequiredPermissions && !refreshCooldown.isExpired ? (
        <RefreshCooldown time={refreshCooldown.label} />
      ) : null}
    </BandSection>
  );
};
