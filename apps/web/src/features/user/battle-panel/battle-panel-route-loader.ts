import { type AnySchema, redirect } from "@tanstack/react-router";
import {
  battlePanelStatisticsSearchParams,
  normalizeBattlePanelCharacterId,
} from "@/features/user/battle-panel/battle-panel-search";
import {
  getGetBattleDurationQueryOptions,
  getGetCombatProfileQueryOptions,
  getGetCurrentStreakQueryOptions,
  getGetHeadToHeadQueryOptions,
  getGetPhGrowthQueryOptions,
  getGetProfessionWinRateQueryOptions,
  getGetRatingGrowthQueryOptions,
  getGetUserCharactersQueryOptions,
} from "@lootlog/client/battlelog";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";
import { prefetchRouteQuery } from "@/lib/router/route-prefetch";
import { LEADERBOARD_SIZE } from "@/components/common/stats-leaderboard-section";
import type { BattleAnalyticsParams } from "./battle-panel-statistics/components/battle-analytics-overview";

import type { QueryClient } from "@tanstack/react-query";

type EnsureBattlePanelCharacterIdOptions = {
  queryClient: QueryClient;
  characterId?: string;
};

export const ensureBattlePanelCharacterId = async ({
  queryClient,
  characterId,
}: EnsureBattlePanelCharacterIdOptions) => {
  if (characterId) {
    return characterId;
  }

  const charactersResponse = await queryClient.ensureQueryData(
    getGetUserCharactersQueryOptions(),
  );

  return characterId ?? charactersResponse.characters[0]?.id;
};

export const prefetchBattleAnalytics = (
  queryClient: QueryClient,
  params: BattleAnalyticsParams,
) =>
  Promise.all([
    prefetchRouteQuery(queryClient, getGetCombatProfileQueryOptions(params)),
    prefetchRouteQuery(queryClient, getGetCurrentStreakQueryOptions(params)),
    prefetchRouteQuery(queryClient, getGetBattleDurationQueryOptions(params)),
    prefetchRouteQuery(
      queryClient,
      getGetHeadToHeadQueryOptions({
        ...params,
        size: LEADERBOARD_SIZE,
      }),
    ),
    prefetchRouteQuery(
      queryClient,
      getGetProfessionWinRateQueryOptions(params),
    ),
    params.matchmaking
      ? prefetchRouteQuery(queryClient, getGetRatingGrowthQueryOptions(params))
      : prefetchRouteQuery(queryClient, getGetPhGrowthQueryOptions(params)),
  ]).catch(() => undefined);

export const loadBattlePanelStatistics = ({
  abortController,
  context,
  location,
  preload,
}: {
  abortController: AbortController;
  context: { queryClient: QueryClient };
  location: { search: AnySchema };
  preload: boolean;
}) =>
  withRouteLoaderCancellation(abortController, async () => {
    if (preload) {
      return null;
    }

    const search = battlePanelStatisticsSearchParams.read(location.search);

    const normalizedCharacterId = normalizeBattlePanelCharacterId(
      search.characterId,
    );

    const characterId = await ensureBattlePanelCharacterId({
      queryClient: context.queryClient,
      characterId: normalizedCharacterId,
    });

    if (!characterId) {
      return null;
    }

    if (!search.characterId) {
      throw redirect({
        to: "/@me/battle-panel/statistics",
        search: {
          ...battlePanelStatisticsSearchParams.decode(location.search),
          characterId,
        },
      });
    }

    void prefetchBattleAnalytics(context.queryClient, {
      characterId,
      period: search.period,
      minLevel: search.minLevel,
      maxLevel: search.maxLevel,
      startDate: search.startDate,
      endDate: search.endDate,
      ph: search.ph,
      matchmaking: false,
    });

    return null;
  });
