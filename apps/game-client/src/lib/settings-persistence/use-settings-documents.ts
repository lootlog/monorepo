import { useGlobalStore } from "@/store/global.store";
import { useGameStore } from "@/store/game.store";
import {
  getGetPreferencesQueryKey,
  getGuildPreferences,
  getPreferences,
} from "@lootlog/client/main";
import { useQuery } from "@tanstack/react-query";
import {
  GUILD_TIMERS_DOCUMENTS_QUERY_KEY_PREFIX,
  decodeSettingsDocuments,
  decodeGuildSettingsDocuments,
  getGuildTimersDocumentsParams,
  getGuildTimersDocumentsQueryKey,
  getSettingsDocumentsParams,
  type GuildSettingsDocuments,
} from "./settings-documents";
import { projectPendingEdit } from "./settings-patch-conflicts";
import { settingsPatchQueue } from "./settings-patch-client";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";

const QUERY_OPTIONS = {
  staleTime: 60_000,
  refetchOnMount: false,
  refetchOnWindowFocus: false,
  retry: false,
} as const;

const useSettingsDocumentsContext = () => {
  const gameAccountId = useGameStore((state) => state.game?.hero.accountId);
  const characterId = useGameStore((state) => state.game?.hero.characterId);

  return { gameAccountId, characterId };
};

export const useSettingsDocuments = () => {
  const gameInitialized = useGlobalStore(
    (state) => state.gameState.gameInitialized,
  );

  const params = getSettingsDocumentsParams(useSettingsDocumentsContext());
  const queryKey = getGetPreferencesQueryKey(params);

  return useQuery({
    queryFn: async ({ signal }) => {
      const initial = await readGameClientBootstrap(
        "settingsDocuments",
        queryKey,
      );

      signal.throwIfAborted();

      const documents =
        initial ??
        decodeSettingsDocuments(await getPreferences(params, { signal }));

      return settingsPatchQueue
        .pendingOperations(queryKey)
        .reduce(projectPendingEdit, documents);
    },
    queryKey,
    enabled: gameInitialized,
    ...QUERY_OPTIONS,
  });
};

export const useGuildTimersDocuments = (guildIds: readonly string[]) => {
  const gameInitialized = useGlobalStore(
    (state) => state.gameState.gameInitialized,
  );

  const params = getGuildTimersDocumentsParams(guildIds);
  const queryKey = getGuildTimersDocumentsQueryKey(guildIds);

  return useQuery({
    queryKey,
    queryFn: async ({ signal }): Promise<GuildSettingsDocuments> => {
      const initial = await readGameClientBootstrap(
        "guildTimerDocuments",
        queryKey,
      );

      signal.throwIfAborted();

      const documents =
        initial ??
        decodeGuildSettingsDocuments(
          await getGuildPreferences(params, {
            signal,
          }),
        );

      return settingsPatchQueue
        .pendingOperations(GUILD_TIMERS_DOCUMENTS_QUERY_KEY_PREFIX)
        .reduce((current, operation) => {
          const id = operation.scope.id;
          const guild = current.guilds[id];

          if (!guild) return current;

          return {
            guilds: {
              ...current.guilds,
              [id]: projectPendingEdit(guild, operation),
            },
          };
        }, documents);
    },
    enabled: gameInitialized && guildIds.length > 0,
    ...QUERY_OPTIONS,
  });
};
