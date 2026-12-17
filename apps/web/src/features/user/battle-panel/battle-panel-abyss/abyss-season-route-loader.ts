import { ensureBattlePanelCharacterId } from "@/features/user/battle-panel/battle-panel-route-loader";
import {
  battlePanelAbyssSeasonSearchParams,
  normalizeBattlePanelCharacterId,
} from "@/features/user/battle-panel/battle-panel-search";
import { ensureRouteQueryData } from "@/lib/router/route-prefetch";
import { getBattlesControllerGetAbyssSeasonsQueryOptions } from "@lootlog/client/battlelog";
import type { QueryClient } from "@tanstack/react-query";
import type { AnySchema } from "@tanstack/react-router";
import { findAbyssSeason } from "./abyss-formatters";

export const loadAbyssSeasonRoute = async ({
  queryClient,
  search,
  seasonId,
}: {
  queryClient: QueryClient;
  search: AnySchema;
  seasonId: string;
}) => {
  const seasonSearch = battlePanelAbyssSeasonSearchParams.read(search);

  const characterId = await ensureBattlePanelCharacterId({
    queryClient,
    characterId: normalizeBattlePanelCharacterId(seasonSearch.characterId),
  });

  if (!characterId) {
    return { search: seasonSearch, characterId, season: undefined };
  }

  const seasons = await ensureRouteQueryData(
    queryClient,
    getBattlesControllerGetAbyssSeasonsQueryOptions({ characterId }),
  );

  return {
    search: seasonSearch,
    characterId,
    season: findAbyssSeason(seasons, seasonId),
  };
};
