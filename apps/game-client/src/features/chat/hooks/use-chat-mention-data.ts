import { getChatMentionSuggestionEntries } from "@/features/chat/chat-mention-suggestions.helpers";
import { buildChatMentionContext } from "@/features/chat/chat-mentions.helpers";
import { CHAT_QUERY_GC_TIME_MS } from "@/features/chat/chat.constants";
import { useGuildMembersSummary } from "@/hooks/api/guild-members-summary-query";
import { useGetCurrentMember, useGetGuildRoles } from "@lootlog/client/main";
import { useGameStore } from "@/store/game.store";

const shouldLoadChatMentionData = (
  guildId: string,
  hasMentionInput: boolean,
  isCommandInput: boolean,
) => guildId !== "" && hasMentionInput && !isCommandInput;

export function useChatMentionData({
  guildId,
  hasMentionInput,
  isCommandInput,
}: {
  guildId: string;
  hasMentionInput: boolean;
  isCommandInput: boolean;
}) {
  const currentCharacterNick = useGameStore(
    (state) => state.game?.hero.name ?? "",
  );

  const shouldLoadMentionData = shouldLoadChatMentionData(
    guildId,
    hasMentionInput,
    isCommandInput,
  );

  const guildMembersQuery = useGuildMembersSummary(
    { guildId },
    {
      query: {
        enabled: shouldLoadMentionData,
      },
    },
  );

  const guildRolesQuery = useGetGuildRoles(
    { guildId },
    {
      query: {
        enabled: shouldLoadMentionData,
        gcTime: CHAT_QUERY_GC_TIME_MS,
        staleTime: 5 * 60 * 1000,
      },
    },
  );

  const guildMembers = guildMembersQuery.data ?? [];
  const guildRoles = guildRolesQuery.data ?? [];

  const { data: currentMember } = useGetCurrentMember(
    { guildId },
    {
      query: {
        enabled: shouldLoadMentionData,
        gcTime: CHAT_QUERY_GC_TIME_MS,
        staleTime: 5 * 60 * 1000,
      },
    },
  );

  return {
    isFetchingMemberNames: guildMembersQuery.isFetching,
    isFetchingRoleNames: guildRolesQuery.isFetching,
    memberSuggestions: getChatMentionSuggestionEntries(guildMembers),
    roleSuggestions: getChatMentionSuggestionEntries(guildRoles),
    mentionContext: buildChatMentionContext({
      currentCharacterNick,
      currentMember,
      members: guildMembers,
      roles: guildRoles,
    }),
  };
}
