import { useGetMemberActivityStats } from "@lootlog/client/activity";
import { mapMemberActivityStatsByDiscordIdAndSource } from "./member-activity-stats.utils";
import { useOrganizationPresence } from "@/hooks/use-organization-presence";

export const useMemberActivity = (guildId: string | undefined) => {
  const { data: memberActivityStats } = useGetMemberActivityStats(
    { guildId: guildId ?? "" },
    { query: { enabled: Boolean(guildId) } },
  );

  const presence = useOrganizationPresence(guildId);

  return {
    memberGamePresenceByDiscordId: presence.game,
    memberWebPresenceByDiscordId: presence.web,
    memberActivityStatsByDiscordIdAndSource:
      mapMemberActivityStatsByDiscordIdAndSource(memberActivityStats),
  };
};
