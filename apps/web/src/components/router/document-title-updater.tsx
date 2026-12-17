import { shouldRefreshDocumentTitleFromQueryCacheEvent } from "./document-title-cache-event";
import type { QueryClient } from "@tanstack/react-query";
import { useMatches } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { Battle } from "@/lib/api/battlelog-types";
import { getBattlesControllerGetBattleQueryKey } from "@lootlog/client/battlelog";
import { getGuildsControllerGetGuildByIdQueryKey } from "@lootlog/client/main";
import { resolveAppNavigation } from "@/navigation/app-navigation";

type DocumentTitleUpdaterProps = {
  queryClient: QueryClient;
};

type CachedGuild = {
  name?: string;
};

function getGuildIdFromMatches(
  matches: ReturnType<typeof useMatches>,
): string | undefined {
  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const match = matches[index];
    const guildId = match?.params.guildId;

    if (guildId !== undefined) {
      return guildId;
    }
  }
}

function getBattleIdFromMatches(
  matches: ReturnType<typeof useMatches>,
): string | undefined {
  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const match = matches[index];
    const battleId = match?.params.battleId;

    if (battleId !== undefined) {
      return battleId;
    }
  }
}

export function DocumentTitleUpdater({
  queryClient,
}: DocumentTitleUpdaterProps) {
  const matches = useMatches();
  const guildId = getGuildIdFromMatches(matches);
  const battleId = getBattleIdFromMatches(matches);

  const guildQueryKey = guildId
    ? getGuildsControllerGetGuildByIdQueryKey({ guildId })
    : undefined;

  const battleQueryKey = battleId
    ? getBattlesControllerGetBattleQueryKey({ battleId })
    : undefined;

  const guildQueryKeyHash = guildQueryKey ? JSON.stringify(guildQueryKey) : "";

  const battleQueryKeyHash = battleQueryKey
    ? JSON.stringify(battleQueryKey)
    : "";

  const [, setCacheVersion] = useState(0);

  const cachedGuildName = guildQueryKey
    ? queryClient.getQueryData<CachedGuild>(guildQueryKey)?.name
    : undefined;

  const cachedBattle = battleQueryKey
    ? queryClient.getQueryData<Battle>(battleQueryKey)
    : undefined;

  const title = resolveAppNavigation({
    matches,
    currentBattle: cachedBattle,
    organizationName: cachedGuildName,
  }).documentTitle;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- query cache subscription that refreshes the title when the guild query changes
  useEffect(() => {
    if (!guildQueryKeyHash) {
      return undefined;
    }

    return queryClient.getQueryCache().subscribe((event) => {
      if (
        !shouldRefreshDocumentTitleFromQueryCacheEvent(event, guildQueryKeyHash)
      ) {
        return;
      }

      setCacheVersion((version) => version + 1);
    });
  }, [guildQueryKeyHash, queryClient]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- query cache subscription that refreshes the title when the battle query changes
  useEffect(() => {
    if (!battleQueryKeyHash) {
      return undefined;
    }

    return queryClient.getQueryCache().subscribe((event) => {
      if (
        !shouldRefreshDocumentTitleFromQueryCacheEvent(
          event,
          battleQueryKeyHash,
        )
      ) {
        return;
      }

      setCacheVersion((version) => version + 1);
    });
  }, [battleQueryKeyHash, queryClient]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- writes the document title
  useEffect(() => {
    document.title = title;
  }, [title]);

  return null;
}
