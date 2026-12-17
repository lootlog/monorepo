import {
  getGetCurrentUserAccessibleGuildsQueryKey,
  useGetCurrentUserAccessibleGuilds,
  getCurrentUserAccessibleGuilds,
} from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";
import {
  applyGameOrganizationAccess,
  getGameAccessPolicy,
  isOrganizationMetadataMissing,
} from "@/lib/game-access-cache";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";

export const useAccessibleGuilds = (enabled = true) => {
  const queryClient = useQueryClient();
  const queryKey = getGetCurrentUserAccessibleGuildsQueryKey();

  return useGetCurrentUserAccessibleGuilds({
    query: {
      queryKey,
      enabled,
      refetchOnMount: false,
      staleTime: 5 * 60_000,
      queryFn: async ({ signal }) => {
        const startingPolicy = getGameAccessPolicy(queryClient);

        let guilds =
          (await readGameClientBootstrap("accessibleGuilds", queryKey)) ??
          (await getCurrentUserAccessibleGuilds({ signal }));

        const policy = getGameAccessPolicy(queryClient);

        if (
          startingPolicy?.version !== policy?.version &&
          isOrganizationMetadataMissing(policy, guilds)
        )
          guilds = await getCurrentUserAccessibleGuilds({
            signal,
          });

        return applyGameOrganizationAccess(queryClient, guilds);
      },
    },
  });
};
