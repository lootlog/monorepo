import { useQueryClient } from "@tanstack/react-query";
import { useRefreshJobUpdates } from "./use-refresh-job-updates";
import { useGuildId } from "@/hooks/context/use-guild-id";
import {
  getGetLatestRefreshJobQueryKey,
  useGetGuildById,
  type GetLatestRefreshJobQueryResult,
} from "@lootlog/client/main";

export const useRefreshJob = () => {
  const queryClient = useQueryClient();
  const routeGuildId = useGuildId() ?? "";

  const { data: guild } = useGetGuildById({
    guildId: routeGuildId,
  });

  const queryKey = getGetLatestRefreshJobQueryKey({
    guildId: routeGuildId,
  });

  useRefreshJobUpdates(
    guild?.id,
    async (update) => {
      const job =
        queryClient.getQueryData<GetLatestRefreshJobQueryResult>(queryKey);

      if (job?.id !== update.jobId) {
        void queryClient.invalidateQueries(
          { queryKey },
          { cancelRefetch: false },
        );

        return;
      }

      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<GetLatestRefreshJobQueryResult>(
        queryKey,
        (cached) =>
          cached?.id === update.jobId
            ? {
                ...cached,
                status: update.status,
                totalMembers: update.totalMembers,
                processedMembers: update.processedMembers,
                failedMembers: update.failedMembers,
              }
            : cached,
      );
    },
    () => void queryClient.invalidateQueries({ queryKey }),
  );
};
