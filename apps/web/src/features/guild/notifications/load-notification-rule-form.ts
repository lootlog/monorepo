import type { QueryClient } from "@tanstack/react-query";
import {
  getGetGuildTargetsQueryOptions,
  getGetGuildRulesQueryOptions,
  getGetWorldsByGuildIdQueryOptions,
  getGetGuildRolesQueryOptions,
} from "@lootlog/client/main";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";

export const loadNotificationRuleForm = ({
  abortController,
  context,
  params,
}: {
  abortController: AbortController;
  context: { queryClient: QueryClient };
  params: { guildId: string };
}) =>
  withRouteLoaderCancellation(abortController, async () => {
    void Promise.all([
      context.queryClient.prefetchQuery(
        getGetGuildTargetsQueryOptions({
          guildId: params.guildId,
        }),
      ),
      context.queryClient.prefetchQuery(
        getGetGuildRulesQueryOptions({
          guildId: params.guildId,
        }),
      ),
      context.queryClient.prefetchQuery(
        getGetWorldsByGuildIdQueryOptions({
          guildId: params.guildId,
        }),
      ),
    ]);
    await context.queryClient.ensureQueryData(
      getGetGuildRolesQueryOptions({
        guildId: params.guildId,
      }),
    );

    return null;
  });
