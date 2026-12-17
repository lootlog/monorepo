import {
  getMembersControllerGetGuildMembersQueryKey,
  type MemberResponseDto as GuildMember,
} from "@lootlog/client/main";
import type { QueryClient } from "@tanstack/react-query";

export const replaceCachedGuildMember = (
  queryClient: QueryClient,
  guildId: string,
  member: GuildMember,
) =>
  queryClient.setQueriesData<GuildMember[]>(
    { queryKey: getMembersControllerGetGuildMembersQueryKey({ guildId }) },
    (members) =>
      members?.map((cached) =>
        cached.userId === member.userId ? member : cached,
      ),
  );
