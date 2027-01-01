import { useQueries } from "@tanstack/react-query";
import { getGuildAnnouncementQueryOptions } from "@/hooks/api/guild-announcement-query";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";
import { useSettingField } from "@/lib/settings-persistence/use-setting-field";

export type GuildAnnouncementEntry = {
  guildId: string;
  guildName: string;
  text: string;
  updatedAt: string;
};

export const useGuildAnnouncements = () => {
  const { areVisibleGuildsResolved, visibleGuilds } = useLootlogGuilds();
  const setting = useSettingField("chat.showOrganizationAnnouncements");

  const guilds =
    setting.ready && setting.value && areVisibleGuildsResolved
      ? visibleGuilds
      : [];

  const results = useQueries({
    queries: guilds.map((guild) => getGuildAnnouncementQueryOptions(guild.id)),
  });

  return guilds.flatMap((guild, index): GuildAnnouncementEntry[] => {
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
