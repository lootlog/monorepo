import { isObjectRecord } from "@lootlog/schema/records";
import { collectLeafPaths } from "@lootlog/domain/settings-paths";
import { invalidateGameClientBootstrap } from "@/lib/game-client-bootstrap";
import { queryClient } from "@/lib/query-client";
import { getFixedT } from "@/i18n/translation";
import { useGameStore } from "@/store/game.store";
import { getCharacterSettingsScopeId } from "@lootlog/domain/settings-documents";
import type { SettingsDomain } from "@lootlog/schema/settings-documents";
import {
  getGetUserPreferencesQueryKey,
  getUserPreferences,
  type SettingsDocumentsContextDto,
  type UserPreferencesResponseDto,
} from "@lootlog/client/main";
import type { QueryKey } from "@tanstack/react-query";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import {
  applyGuildSettingsOperation,
  applySettingsOperation,
  GUILD_TIMERS_DOCUMENTS_QUERY_KEY_PREFIX,
  getSettingsDocumentsQueryKey,
  mergeSettingsDocuments,
  type GuildSettingsDocuments,
  type SettingsDocuments,
  type SettingsDocumentsContext,
  type SettingsOperation,
  type SettingsScope,
  type SettingsScopeType,
} from "./settings-documents";
import {
  guardSettingsEdit,
  sendSettingsEdits,
} from "./settings-patch-conflicts";
import { createSettingsPatchQueue } from "./settings-patch-queue";
import { useSettingsSaveStatusStore } from "./settings-save-status.store";

const getCurrentSettingsContext = (): SettingsDocumentsContext => {
  const hero = useGameStore.getState().game?.hero;

  return {
    gameAccountId: hero?.accountId,
    characterId: hero?.characterId,
  };
};

const getCurrentUserId = () =>
  queryClient.getQueryData<UserPreferencesResponseDto>(
    getGetUserPreferencesQueryKey(),
  )?.userId;

export const getCurrentSettingsDocumentsQueryKey = () =>
  getSettingsDocumentsQueryKey(getCurrentSettingsContext());

export const readCurrentSettingsDocuments = () =>
  queryClient.getQueryData(getCurrentSettingsDocumentsQueryKey());

const resolveSettingsScope = (
  scopeType: SettingsScopeType,
  guildId?: string,
): SettingsScope | undefined => {
  const context = getCurrentSettingsContext();

  switch (scopeType) {
    case "USER": {
      const userId = getCurrentUserId();

      if (!userId && !context.gameAccountId) return undefined;

      return { type: "USER", id: userId ?? "" };
    }

    case "GAME_ACCOUNT":
      return context.gameAccountId
        ? { type: "GAME_ACCOUNT", id: context.gameAccountId }
        : undefined;

    case "CHARACTER":
      return context.gameAccountId && context.characterId
        ? {
            type: "CHARACTER",
            id: getCharacterSettingsScopeId(
              context.gameAccountId,
              context.characterId,
            ),
          }
        : undefined;

    case "GUILD":
      return guildId ? { type: "GUILD", id: guildId } : undefined;
  }
};

const isGuildOperation = (operation: SettingsOperation) =>
  operation.scope.type === "GUILD";

const getPatchContext = (
  operations: SettingsOperation[],
): SettingsDocumentsContextDto | undefined => {
  if (operations.every(isGuildOperation)) {
    return { guildId: operations[0]?.scope.id };
  }

  if (operations.some(isGuildOperation)) return undefined;

  const { gameAccountId, characterId } = getCurrentSettingsContext();
  const context: SettingsDocumentsContextDto = {};

  if (gameAccountId) {
    context.gameAccountId = gameAccountId;

    if (characterId) context.characterId = characterId;
  }

  return context;
};

const applyOptimisticOperation = (
  queryKey: QueryKey,
  operation: SettingsOperation,
) => {
  if (isGuildOperation(operation)) {
    queryClient.setQueriesData<GuildSettingsDocuments>(
      { queryKey },
      (current) => applyGuildSettingsOperation(current, operation),
    );

    return;
  }

  queryClient.setQueryData<SettingsDocuments>(queryKey, (current) =>
    applySettingsOperation(current, operation),
  );
};

const applyServerDocuments = (
  response: SettingsDocuments,
  operations: SettingsOperation[],
) => {
  const context = getPatchContext(operations);

  if (operations.some(isGuildOperation))
    invalidateGameClientBootstrap("guildTimerDocuments");

  if (operations.some((operation) => !isGuildOperation(operation)))
    invalidateGameClientBootstrap("settingsDocuments");

  if (!context) return false;

  if (context.guildId) {
    const guildId = context.guildId;
    let applied = false;
    let needsRefresh = false;

    const queries = queryClient.getQueriesData<GuildSettingsDocuments>({
      queryKey: GUILD_TIMERS_DOCUMENTS_QUERY_KEY_PREFIX,
    });

    for (const [queryKey, documents] of queries) {
      const params = queryKey[1];

      if (
        !isObjectRecord(params) ||
        !String(params.guildIds).split(",").includes(guildId)
      )
        continue;

      if (!documents?.guilds[guildId]) needsRefresh = true;
      void queryClient.cancelQueries({ queryKey, exact: true });
    }

    queryClient.setQueriesData<GuildSettingsDocuments>(
      { queryKey: GUILD_TIMERS_DOCUMENTS_QUERY_KEY_PREFIX },
      (current) => {
        const guildDocuments = current?.guilds[guildId];

        if (!current || !guildDocuments) return current;
        applied = true;

        return {
          guilds: {
            ...current.guilds,
            [guildId]:
              mergeSettingsDocuments(guildDocuments, response) ??
              guildDocuments,
          },
        };
      },
    );

    return applied && !needsRefresh;
  }

  const queryKey = getCurrentSettingsDocumentsQueryKey();

  void queryClient.cancelQueries({ queryKey });

  if (!queryClient.getQueryData(queryKey)) return false;

  queryClient.setQueryData(queryKey, (current) =>
    mergeSettingsDocuments(current, response),
  );

  return true;
};

export const settingsPatchQueue = createSettingsPatchQueue({
  send: async (operations, options) => {
    const context = getPatchContext(operations);

    if (!operations.some(({ scope }) => scope.type === "USER" && !scope.id))
      return sendSettingsEdits(operations, context, options);

    const userId =
      getCurrentUserId() ??
      (
        await queryClient.fetchQuery({
          queryKey: getGetUserPreferencesQueryKey(),
          queryFn: ({ signal }) => getUserPreferences({ signal }),
          retry: false,
        })
      ).userId;

    if (!userId) throw new Error("Missing settings user");

    return sendSettingsEdits(
      operations.map((operation) =>
        operation.scope.type === "USER" && !operation.scope.id
          ? { ...operation, scope: { type: "USER", id: userId } }
          : operation,
      ),
      context,
      options,
    );
  },
  applyOptimistic: ({ operation, queryKeys }) => {
    for (const queryKey of queryKeys) {
      applyOptimisticOperation(queryKey, operation);
    }
  },
  applyServerDocuments,
  reconcile: async (queryKeys) => {
    await Promise.all(
      queryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  },
  onStatus: (status) =>
    useSettingsSaveStatusStore
      .getState()
      .setStatus(status, () => void settingsPatchQueue.retry()),
  onError: () => {
    showRuntimeMessage(getFixedT("settings")("saveStatus.error"));
  },
});

export const flushSettingsOnPageHide = () => {
  const flush = () => void settingsPatchQueue.flush({ keepalive: true });
  window.addEventListener("pagehide", flush, true);

  return () => window.removeEventListener("pagehide", flush, true);
};

export type EnqueueSettingsPatchInput = {
  domain: SettingsDomain;
  set?: SettingsOperation["set"];
  unset?: string[];
  scopeType?: SettingsScopeType;
  guildId?: string;
  afterSave?: () => void;
  previousLists?: Record<string, readonly string[]>;
  onlyIfDefault?: boolean;
};

export const enqueueSettingsPatch = ({
  domain,
  set = {},
  unset = [],
  scopeType = "USER",
  guildId,
  afterSave,
  previousLists,
  onlyIfDefault,
}: EnqueueSettingsPatchInput): boolean => {
  const scope = resolveSettingsScope(scopeType, guildId);

  if (!scope || (Object.keys(set).length === 0 && unset.length === 0)) {
    return false;
  }

  const queryKeys: QueryKey[] =
    scope.type === "GUILD"
      ? [GUILD_TIMERS_DOCUMENTS_QUERY_KEY_PREFIX]
      : [getCurrentSettingsDocumentsQueryKey()];

  const settingKeys = [
    ...collectLeafPaths(set).map(({ path }) => path),
    ...unset,
  ].map((path) => `${domain}.${path}`);

  const saveStatusStore = useSettingsSaveStatusStore.getState();
  saveStatusStore.markKeys(settingKeys, "saving");

  const marks = useSettingsSaveStatusStore.getState().keyMarks;

  const documents =
    scope.type === "GUILD"
      ? queryClient
          .getQueriesData<GuildSettingsDocuments>({
            queryKey: GUILD_TIMERS_DOCUMENTS_QUERY_KEY_PREFIX,
          })
          .sort(
            ([a], [b]) =>
              (queryClient.getQueryState(b)?.dataUpdatedAt ?? 0) -
              (queryClient.getQueryState(a)?.dataUpdatedAt ?? 0),
          )
          .map(([, documents]) => documents?.guilds[scope.id])
          .find(Boolean)
      : readCurrentSettingsDocuments();

  settingsPatchQueue.enqueue({
    operation: guardSettingsEdit(
      { domain, scope, set, unset },
      documents,
      previousLists,
      onlyIfDefault,
    ),
    queryKeys,
    afterSave: () => {
      const current = useSettingsSaveStatusStore.getState().keyMarks;
      saveStatusStore.markKeys(
        settingKeys.filter(
          (key) =>
            current[key] === marks[key] || current[key]?.status !== "saving",
        ),
        "saved",
      );
      afterSave?.();
    },
  });

  return true;
};
