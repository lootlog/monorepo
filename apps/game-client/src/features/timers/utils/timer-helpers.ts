import { formatCharacterLabel, formatLevel } from "@lootlog/domain/profession";
import { uniqBy } from "es-toolkit";
import type { Timer } from "@/api/timers.api";
import type { GuildMember } from "@/types/guild-member";

export const TIMER_TOOLTIP_DATE_FORMAT = "dd.MM HH:mm:ss";

export const getLevelSuffix = (npc: Timer["npc"]) => {
  if (npc.lvl === 0) return "";

  return ` (${formatLevel(npc.lvl, npc.prof)})`;
};

export const getTimerMembers = (timer: Timer): GuildMember[] => {
  if (timer.members && timer.members.length > 0) return timer.members;

  if (timer.member) return [timer.member];

  return [];
};

export const getMembersWithGuilds = (
  members: GuildMember[],
  guildNamesById: Record<string, string>,
  actorCharactersByMemberId: Timer["actorCharactersByMemberId"] = {},
): {
  id: GuildMember["id"];
  memberLabel: string;
  characterLabel?: string;
}[] => {
  return uniqBy(members, (member) => member.id).map((member) => {
    const guildName = guildNamesById[member.guildId];
    const actorCharacter = actorCharactersByMemberId[String(member.id)];

    const characterLabel = actorCharacter
      ? formatCharacterLabel(actorCharacter)
      : undefined;

    const memberLabel = guildName
      ? `${member.name} (${guildName})`
      : member.name;

    return { id: member.id, memberLabel, characterLabel };
  });
};
