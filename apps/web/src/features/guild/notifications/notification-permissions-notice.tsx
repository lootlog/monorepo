import { GuildDiscordSyncNotice } from "@/components/common/guild-discord-sync-notice";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";

export const NotificationPermissionsNotice = ({
  sync,
}: ComponentProps<typeof GuildDiscordSyncNotice>) => {
  const { t } = useTranslation();

  if (sync.permissionStatus === "ok") return null;

  if (sync.query.isLoading) {
    return (
      <span role="status" className="sr-only">
        {t("settings.guildInfo.syncUnknown.loading")}
      </span>
    );
  }

  return (
    <div className="px-3 pb-3">
      <GuildDiscordSyncNotice sync={sync} />
    </div>
  );
};
