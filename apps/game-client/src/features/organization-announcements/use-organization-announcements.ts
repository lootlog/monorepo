import { useQueries } from "@tanstack/react-query";
import { getOrganizationAnnouncementQueryOptions } from "@/hooks/api/organization-announcement-query";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";
import { useSettingField } from "@/lib/settings-persistence/use-setting-field";

export type OrganizationAnnouncementEntry = {
  guildId: string;
  guildName: string;
  text: string;
  updatedAt: string;
};

export const useOrganizationAnnouncements = () => {
  const { areVisibleGuildsResolved, visibleGuilds } = useLootlogGuilds();
  const setting = useSettingField("chat.showOrganizationAnnouncements");

  const guilds =
    setting.ready && setting.value && areVisibleGuildsResolved
      ? visibleGuilds
      : [];

  const results = useQueries({
    queries: guilds.map((guild) =>
      getOrganizationAnnouncementQueryOptions(guild.id),
    ),
  });

  return guilds.flatMap((guild, index): OrganizationAnnouncementEntry[] => {
    const announcement = results[index]?.data;

    return announcement?.enabled
      ? [
          {
            guildId: guild.id,
            guildName: guild.name,
            text: announcement.text,
            updatedAt: announcement.updatedAt,
          },
        ]
      : [];
  });
};
