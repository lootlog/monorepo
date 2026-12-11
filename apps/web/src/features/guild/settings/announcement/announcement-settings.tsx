import { useTranslation } from "react-i18next";
import { useGuildsControllerGetGuildAnnouncement } from "@lootlog/client/main";
import { SettingsTabPage } from "@/components/common/settings-tab-page";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { AnnouncementForm } from "./announcement-form";
import { AnnouncementSkeletonSection } from "./announcement-skeleton-section";

export const AnnouncementSettings = () => {
  const { t } = useTranslation();
  const guildId = useGuildId() ?? "";

  const { data: announcement, isSuccess } =
    useGuildsControllerGetGuildAnnouncement({ guildId });

  return (
    <SettingsTabPage title={t("settings.guildNavigation.announcement")}>
      {isSuccess ? (
        <AnnouncementForm guildId={guildId} announcement={announcement} />
      ) : (
        <AnnouncementSkeletonSection />
      )}
    </SettingsTabPage>
  );
};
