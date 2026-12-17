import { createFileRoute, notFound } from "@tanstack/react-router";
import { MemberStatsPage } from "@/features/guild/stats/member-stats-page";
import { StatsDetailPageSkeleton } from "@/features/guild/stats/stats-detail-page-skeleton";
import { StatsMobileListSkeleton } from "@/features/guild/stats/components/stats-mobile-list-skeleton";
import { buildMemberKillsParams } from "@/features/guild/stats/utils/build-stats-query-params";
import {
  getKillsControllerGetMemberKillsQueryOptions,
  getMembersControllerGetGuildMemberReferencesQueryOptions,
} from "@lootlog/client/main";

import { readStatsSettings } from "@/features/guild/stats/hooks/use-stats-settings";
import { statsSearchParams } from "@/features/guild/stats/stats-search";
import { readGuildWorld } from "@/hooks/context/use-guild-world";
import {
  rethrowNotFoundOrError,
  withRouteLoaderCancellation,
} from "@/lib/router/route-errors";

export const Route = createFileRoute(
  "/_authenticated/$guildId/stats/members/$memberId",
)({
  staticData: {
    navigation: ({ t, match, parentPath, currentEntityLabel }) => ({
      ancestors: [
        {
          label: t("common.breadcrumbs.memberRanking"),
          path: `${parentPath}/ranking`,
        },
      ],
      label:
        currentEntityLabel ||
        t("common.breadcrumbs.memberFallback", { id: match.params?.memberId }),
    }),
  },
  validateSearch: statsSearchParams.decode,
  loader: ({ abortController, context, location, params }) =>
    withRouteLoaderCancellation(abortController, async () => {
      const memberId = Number.parseInt(params.memberId, 10);

      if (Number.isNaN(memberId)) {
        throw notFound({ throw: true });
      }

      try {
        const [memberKills] = await Promise.all([
          context.queryClient.ensureQueryData(
            getKillsControllerGetMemberKillsQueryOptions(
              {
                guildId: params.guildId,
                memberId: params.memberId,
              },
              buildMemberKillsParams(
                readStatsSettings(
                  location.search,
                  readGuildWorld(params.guildId, location.searchStr),
                ),
              ),
            ),
          ),
          context.queryClient.ensureQueryData(
            getMembersControllerGetGuildMemberReferencesQueryOptions(
              { guildId: params.guildId },
              {
                includeInactive: true,
              },
            ),
          ),
        ]);

        if (!memberKills.member) {
          throw notFound({ throw: true });
        }

        return null;
      } catch (error) {
        rethrowNotFoundOrError(error);
      }
    }),
  component: MemberStatsPage,
  pendingComponent: () => (
    <StatsDetailPageSkeleton
      mobileSkeleton={<StatsMobileListSkeleton media="npcTile" />}
    />
  ),
});
