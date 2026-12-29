import { InfoActivitySection } from "./info-activity-section";
import { InfoSyncSection } from "./info-sync-section";
import { BandSection } from "@lootlog/ui/components/band-section";
import { GuildDiscordSyncNotice } from "@/components/common/guild-discord-sync-notice";
import { useGuildDiscordSync } from "@/hooks/api/use-guild-discord-sync";
import { MetaItem } from "@/components/common/meta-item";
import { Check, Dot } from "lucide-react";
import { Badge } from "@lootlog/ui/components/badge";
import { useTranslation } from "react-i18next";
import type { DiscordGuildSyncStateResponseDto } from "@lootlog/client/main";
import {
  DATE_TIME_WITH_SECONDS_FORMAT,
  timestampToDate,
} from "@/utils/date/parse-timestamp-to-date";
import { SettingsTabPage } from "@/components/common/settings-tab-page";
import { InfoSettingsSkeletonSections } from "./info-skeleton-sections";

const permissionVariants = {
  ok: "ready",
  missing: "alert",
  unknown: "outline",
} as const;

const getGuildSyncPresentation = (
  data: DiscordGuildSyncStateResponseDto | undefined,
  notAvailable: string,
  noErrors: string,
  syncError: string,
) => ({
  channelCount: data?.channelCount ?? 0,
  lastAttempt: data?.lastAttemptAt
    ? timestampToDate(data.lastAttemptAt, DATE_TIME_WITH_SECONDS_FORMAT)
    : notAvailable,
  lastError: data?.lastError ? syncError : noErrors,
  lastSuccess: data?.lastSuccessAt
    ? timestampToDate(data.lastSuccessAt, DATE_TIME_WITH_SECONDS_FORMAT)
    : notAvailable,
  requiredPermissions: data?.requiredPermissions ?? [],
  selectableChannelCount: data?.selectableChannelCount ?? 0,
});

export const InfoSettings = () => {
  const { t } = useTranslation();
  const sync = useGuildDiscordSync();

  const { query, permissionStatus } = sync;

  const { data, isLoading } = query;
  const hasRequiredPermissions = permissionStatus === "ok";

  const {
    channelCount,
    lastAttempt,
    lastError,
    lastSuccess,
    requiredPermissions,
    selectableChannelCount,
  } = getGuildSyncPresentation(
    data,
    t("settings.guildInfo.notAvailable"),
    t("settings.guildInfo.noErrors"),
    t("settings.guildInfo.syncUnknown.error"),
  );

  return (
    <SettingsTabPage title={t("settings.guildInfo.title")}>
      {!hasRequiredPermissions && (
        <div className="p-3">
          <GuildDiscordSyncNotice sync={sync} />
        </div>
      )}
      {isLoading ? (
        <InfoSettingsSkeletonSections />
      ) : (
        <>
          <InfoSyncSection
            sync={sync}
            channelCount={channelCount}
            selectableChannelCount={selectableChannelCount}
          />

          <BandSection
            id="guild-info-permissions"
            title={t("settings.guildInfo.permissionSection.title")}
            trailing={
              <Badge variant={permissionVariants[permissionStatus]}>
                {t(`settings.guildInfo.permissions.${permissionStatus}`)}
              </Badge>
            }
          >
            {requiredPermissions.length > 0 ? (
              <ul className="grid gap-x-4 gap-y-3 min-[23rem]:grid-cols-2 sm:grid-cols-3">
                {requiredPermissions.map((permission) => (
                  <li key={permission}>
                    <MetaItem
                      icon={hasRequiredPermissions ? Check : Dot}
                      className="whitespace-normal wrap-anywhere"
                    >
                      <span className="text-foreground">
                        {t(
                          `settings.guildInfo.discordPermissions.${permission}`,
                          { defaultValue: permission },
                        )}
                      </span>
                    </MetaItem>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("settings.guildInfo.notAvailable")}
              </p>
            )}
          </BandSection>

          <InfoActivitySection
            hasData={data !== undefined}
            lastAttempt={lastAttempt}
            lastSuccess={lastSuccess}
            lastError={lastError}
          />
        </>
      )}
    </SettingsTabPage>
  );
};
