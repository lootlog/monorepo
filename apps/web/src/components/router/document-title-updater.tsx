import { shouldRefreshDocumentTitleFromQueryCacheEvent } from "./document-title-cache-event";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { useMatches, useParams } from "@tanstack/react-router";
import { useEffect, useSyncExternalStore } from "react";
import type { Battle } from "@/lib/api/battlelog-types";
import { getGetBattleQueryKey } from "@lootlog/client/battlelog";
import { getReservationSpotName } from "@/lib/reservation-spot-name";
import {
  getListReservationSpotsQueryKey,
  type ReservationSpotsResponseDto,
  getGetGuildByIdQueryKey,
} from "@lootlog/client/main";
import { resolveAppNavigation } from "@/navigation/app-navigation";

type DocumentTitleUpdaterProps = {
  queryClient: QueryClient;
};

type CachedGuild = {
  name?: string;
};

function useTitleData<T>(client: QueryClient, key: QueryKey | undefined) {
  const hash = key ? JSON.stringify(key) : "";

  return useSyncExternalStore(
    (notify) => {
      if (!hash) return () => undefined;

      return client.getQueryCache().subscribe((event) => {
        if (shouldRefreshDocumentTitleFromQueryCacheEvent(event, hash))
          notify();
      });
    },
    () => (key ? client.getQueryData<T>(key) : undefined),
  );
}

export function DocumentTitleUpdater({
  queryClient,
}: DocumentTitleUpdaterProps) {
  const matches = useMatches();

  const { guildId, battleId, reservationId } = useParams({ strict: false });

  const guild = useTitleData<CachedGuild>(
    queryClient,
    guildId ? getGetGuildByIdQueryKey({ guildId }) : undefined,
  );

  const battle = useTitleData<Battle>(
    queryClient,
    battleId ? getGetBattleQueryKey({ battleId }) : undefined,
  );

  const spots = useTitleData<ReservationSpotsResponseDto>(
    queryClient,
    guildId && reservationId
      ? getListReservationSpotsQueryKey({ guildId })
      : undefined,
  );

  const title = resolveAppNavigation({
    matches,
    currentBattle: battle,
    organizationName: guild?.name,
    currentEntityLabel: getReservationSpotName(spots, reservationId),
  }).documentTitle;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- writes the document title
  useEffect(() => {
    document.title = title;
  }, [title]);

  return null;
}
