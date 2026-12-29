import { useGuildId } from "@/hooks/context/use-guild-id";
import { useRefreshJobUpdates } from "@/hooks/utils/use-refresh-job-updates";
import {
  getGetGuildMembersQueryKey,
  useGetGuildById,
} from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";

export const useMemberRefreshInvalidation = () => {
  const queryClient = useQueryClient();
  const routeGuildId = useGuildId();

  const { data: guild } = useGetGuildById({
    guildId: routeGuildId ?? "",
  });

  const invalidateMembers = (guildId: string) =>
    void queryClient.invalidateQueries({
      queryKey: getGetGuildMembersQueryKey({ guildId }),
    });

  useRefreshJobUpdates(
    guild?.id,
    (data) => {
      if (
        data.refreshedIds?.length ||
        data.skippedIds?.length ||
        data.failedIds?.length
      ) {
        invalidateMembers(routeGuildId ?? data.guildId);
      }
    },
    () => {
      if (guild) invalidateMembers(routeGuildId ?? guild.id);
    },
  );
};
