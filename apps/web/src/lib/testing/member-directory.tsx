import {
  getGetGuildMemberReferencesQueryKey,
  type MemberReferenceResponseDto,
} from "@lootlog/client/main";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { createGuildTestWrapper } from "@/lib/testing/router";

export const createMemberDirectoryTestWrapper = async (
  members?: MemberReferenceResponseDto[],
) => {
  const GuildWrapper = await createGuildTestWrapper();

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, ...(members && { staleTime: Infinity }) },
    },
  });

  if (members)
    queryClient.setQueryData(
      getGetGuildMemberReferencesQueryKey(
        { guildId: "guild-1" },
        { includeInactive: true },
      ),
      members,
    );

  return function MemberDirectoryTestWrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>
        <GuildWrapper>{children}</GuildWrapper>
      </QueryClientProvider>
    );
  };
};
