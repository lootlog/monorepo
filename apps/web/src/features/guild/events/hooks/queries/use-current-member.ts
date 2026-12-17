import { useGetCurrentMember } from "@lootlog/client/main";

export const useCurrentMember = (guildId: string | undefined) =>
  useGetCurrentMember(
    { guildId: guildId ?? "" },
    {
      query: {
        enabled: Boolean(guildId),
        staleTime: 30_000,
      },
    },
  );
