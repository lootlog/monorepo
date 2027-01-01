import { recordKeys } from "@/utils/record-keys";
import { useEffect, useRef } from "react";
import { isObjectRecord } from "@lootlog/schema/records";
import { useAccessibleGuilds } from "@/hooks/api/use-accessible-guilds";
import { useUserPreferences } from "@/hooks/api/use-user-preferences";
import { queryClient } from "@/lib/query-client";
import { migrateHotkeysState, useHotkeysStore } from "@/store/hotkeys.store";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import { useSettingsStore } from "@/store/settings.store";
import { useGlobalStore } from "@/store/global.store";
import { useGameStore } from "@/store/game.store";
import { TIMERS_STORAGE_KEY, useTimersStore } from "@/store/timers.store";
import { decodeTimerSettings } from "@lootlog/schema/timer-settings";
import { GLOBAL_TIMER_SETTINGS_KEY } from "@/store/timer-settings-sync";
import { npcsDetectionProcessor } from "@/processors/npcs-detection-processor";
import {
  createDetectorSettings,
  createNotificationsSettings,
} from "@/lib/game-account-preferences";
import { getGuildIds } from "@/lib/api/generated-helpers";
import {
  areSettingsValuesEqual,
  getGuildTimersDocumentsQueryKey,
  selectSettingsSource,
  selectSettingsValue,
  type SettingsDocuments,
} from "./settings-documents";
import {
  enqueueSettingsPatch,
  flushSettingsOnPageHide,
  readCurrentSettingsDocuments,
} from "./settings-patch-client";
import {
  markSettingsImportDone,
  planSettingsImport,
  readSettingsImportState,
  type SettingsImportState,
} from "./settings-import";
import {
  useGuildTimersDocuments,
  useSettingsDocuments,
} from "./use-settings-documents";

export const applyTimerDocuments = (documents: SettingsDocuments) => {
  const decoded = decodeTimerSettings({
    generalConfig: selectSettingsValue(documents, "timers.generalConfig"),
    alwaysVisibleExpiredTimers: selectSettingsValue(
      documents,
      "timers.alwaysVisibleExpiredTimers",
    ),
    timerFiltersEnabled: selectSettingsValue(
      documents,
      "timers.timerFiltersEnabled",
    ),
    colorFiltersEnabled: selectSettingsValue(
      documents,
      "timers.colorFiltersEnabled",
    ),
    timersSortOrder: selectSettingsValue(documents, "timers.timersSortOrder"),
    customLists: selectSettingsValue(documents, "timers.customLists"),
    displayConfig: selectSettingsValue(
      documents,
      "appearance.timers.displayConfig",
    ),
    customColors: selectSettingsValue(
      documents,
      "appearance.timers.customColors",
    ),
    timersColors: selectSettingsValue(
      documents,
      "appearance.timers.timersColors",
    ),
    defaultColorNames: selectSettingsValue(
      documents,
      "appearance.timers.defaultColorNames",
    ),
    overriddenDefaultColors: selectSettingsValue(
      documents,
      "appearance.timers.overriddenDefaultColors",
    ),
    hiddenDefaultColors: selectSettingsValue(
      documents,
      "appearance.timers.hiddenDefaultColors",
    ),
  });

  const defaults = useTimersStore.getInitialState();
  const updatedAt = documents.domains.timers?.updatedAt;

  const next: Partial<TimersProjection> = {
    generalConfig: { ...defaults.generalConfig, ...decoded.generalConfig },
    displayConfig: {
      ...defaults.displayConfig,
      ...decoded.displayConfig,
    },
    alwaysVisibleExpiredTimers:
      decoded.alwaysVisibleExpiredTimers ?? defaults.alwaysVisibleExpiredTimers,
    timerFiltersEnabled:
      decoded.timerFiltersEnabled ?? defaults.timerFiltersEnabled,
    colorFiltersEnabled:
      decoded.colorFiltersEnabled ?? defaults.colorFiltersEnabled,
    timersSortOrder: decoded.timersSortOrder ?? defaults.timersSortOrder,
    customLists: decoded.customLists ?? defaults.customLists,
    customColors: decoded.customColors ?? defaults.customColors,
    timersColors: decoded.timersColors ?? defaults.timersColors,
    defaultColorNames: decoded.defaultColorNames ?? defaults.defaultColorNames,
    overriddenDefaultColors:
      decoded.overriddenDefaultColors ?? defaults.overriddenDefaultColors,
    hiddenDefaultColors:
      decoded.hiddenDefaultColors ?? defaults.hiddenDefaultColors,
  };

  if (updatedAt) next.updatedAt = Date.parse(updatedAt);

  setTimersStateIfChanged(next);
  setGuildTimerLists(
    GLOBAL_TIMER_SETTINGS_KEY,
    selectSettingsValue(documents, "timers.hiddenTimers"),
    selectSettingsValue(documents, "timers.pinnedTimers"),
  );
};

type TimersState = ReturnType<typeof useTimersStore.getState>;

type TimersProjection = Pick<
  TimersState,
  | "updatedAt"
  | "generalConfig"
  | "displayConfig"
  | "alwaysVisibleExpiredTimers"
  | "timerFiltersEnabled"
  | "colorFiltersEnabled"
  | "timersSortOrder"
  | "customLists"
  | "customColors"
  | "timersColors"
  | "defaultColorNames"
  | "overriddenDefaultColors"
  | "hiddenDefaultColors"
>;

const setTimersStateIfChanged = (next: Partial<TimersProjection>) => {
  const store = useTimersStore.getState();
  const changed: Partial<TimersProjection> = {};

  for (const key of recordKeys(next)) {
    if (!areSettingsValuesEqual(store[key], next[key])) {
      Object.assign(changed, { [key]: next[key] });
    }
  }

  if (Object.keys(changed).length > 0) useTimersStore.setState(changed);
};

const setGuildTimerLists = (
  key: string,
  hiddenTimers: string[],
  pinnedTimers: string[],
) => {
  const store = useTimersStore.getState();

  const changed: Partial<Pick<TimersState, "hiddenTimers" | "pinnedTimers">> =
    {};

  if (!areSettingsValuesEqual(store.hiddenTimers[key], hiddenTimers)) {
    changed.hiddenTimers = { ...store.hiddenTimers, [key]: hiddenTimers };
  }

  if (!areSettingsValuesEqual(store.pinnedTimers[key], pinnedTimers)) {
    changed.pinnedTimers = { ...store.pinnedTimers, [key]: pinnedTimers };
  }

  if (Object.keys(changed).length > 0) useTimersStore.setState(changed);
};

const readGuildDocuments = (guildIds: readonly string[]) =>
  queryClient.getQueryData(getGuildTimersDocumentsQueryKey(guildIds));

const applyProjections = (
  documents: SettingsDocuments,
  hasCharacterScope: boolean,
  imported: SettingsImportState["done"],
) => {
  if (
    imported.controls &&
    selectSettingsSource(documents, "controls.hotkeys")
  ) {
    useHotkeysStore
      .getState()
      .applyBindings(
        migrateHotkeysState(
          { bindings: selectSettingsValue(documents, "controls.hotkeys") },
          8,
        ).bindings,
      );
  }

  if (
    imported.general &&
    selectSettingsSource(documents, "general.allowWorldSelection")
  ) {
    useSettingsStore
      .getState()
      .setAllowWorldSelection(
        selectSettingsValue(documents, "general.allowWorldSelection"),
      );
  }

  if (!hasCharacterScope || !imported.gameData) return;

  if (selectSettingsSource(documents, "gameData.battlePanel")) {
    useBattlePanelStore
      .getState()
      .setBattleCollectionEnabled(
        selectSettingsValue(documents, "gameData.battlePanel")
          .isBattleCollectionEnabled ?? false,
      );
  }

  if (selectSettingsSource(documents, "gameData.pvp")) {
    useBattlePanelStore
      .getState()
      .hydratePvp(selectSettingsValue(documents, "gameData.pvp"));
  }
};

const readPersistedTimersState = () => {
  try {
    const raw = localStorage.getItem(TIMERS_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;

    return isObjectRecord(parsed) ? parsed.state : null;
  } catch {
    return null;
  }
};

const readLocalSnapshot = () => {
  const { bindings } = useHotkeysStore.getState();

  return {
    timers: readPersistedTimersState(),
    hotkeys: areSettingsValuesEqual(
      bindings,
      useHotkeysStore.getInitialState().bindings,
    )
      ? {}
      : bindings,
    allowWorldSelection: useSettingsStore.getState().allowWorldSelection,
    battlePanel: {
      isBattleCollectionEnabled:
        useBattlePanelStore.getState().isBattleCollectionEnabled,
    },
  };
};

const enqueueImport = (plan: ReturnType<typeof planSettingsImport>) => {
  const byDomain = Object.groupBy(plan.patches, (patch) => patch.domain);

  for (const domain of plan.domains) {
    const patches = byDomain[domain] ?? [];
    let remaining = patches.length;

    if (!remaining) markSettingsImportDone(domain);

    for (const patch of patches) {
      enqueueSettingsPatch({
        ...patch,
        onlyIfDefault: true,
        afterSave: () => {
          remaining--;

          if (!remaining) markSettingsImportDone(domain);
        },
      });
    }
  }
};

export const useSettingsHydration = () => {
  const gameInitialized = useGlobalStore(
    (state) => state.gameState.gameInitialized,
  );

  const accountId = useGameStore((state) => state.game?.hero.accountId);
  const characterId = useGameStore((state) => state.game?.hero.characterId);
  const hasCharacterScope = Boolean(accountId && characterId);
  const documents = useSettingsDocuments();

  const loaded =
    documents.isSuccess && !documents.isFetching ? documents.data : undefined;

  const userId = useUserPreferences(gameInitialized).data?.userId;

  const {
    data: guilds,
    isSuccess: areGuildsLoaded,
    isFetching: areGuildsFetching,
  } = useAccessibleGuilds();

  const guildIds = getGuildIds(guilds);

  const guildDocumentsQuery = useGuildTimersDocuments(guildIds);
  const guildDocuments = guildDocumentsQuery.data;

  const areGuildDocumentsReady =
    areGuildsLoaded &&
    !areGuildsFetching &&
    (guildIds.length === 0 ||
      (guildDocumentsQuery.isSuccess && !guildDocumentsQuery.isFetching));

  const importedRef = useRef<SettingsImportState["done"] | null>(null);
  const seededAccountsRef = useRef<Set<string>>(new Set());

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- pagehide listener that flushes pending settings writes
  useEffect(() => flushSettingsOnPageHide(), []);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- imports the server settings documents into the settings stores once they load
  useEffect(() => {
    if (!loaded) return;
    const done = importedRef.current ?? readSettingsImportState().done;
    importedRef.current = done;

    if (
      userId &&
      (!done.controls ||
        !done.general ||
        (!done.gameData && hasCharacterScope) ||
        (!done.timers && areGuildDocumentsReady))
    ) {
      const plan = planSettingsImport({
        documents: readCurrentSettingsDocuments() ?? loaded,
        guildDocuments: readGuildDocuments(guildIds),
        local: readLocalSnapshot(),
        done: areGuildDocumentsReady ? done : { ...done, timers: true },
        accessibleGuildIds: guildIds,
        hasCharacterScope,
      });

      enqueueImport(plan);

      for (const domain of plan.domains) done[domain] = true;
    }

    const current = readCurrentSettingsDocuments() ?? loaded;
    applyProjections(current, hasCharacterScope, done);

    if (done.timers) applyTimerDocuments(current);
  }, [areGuildDocumentsReady, guildIds, hasCharacterScope, loaded, userId]);

  const canProjectGuilds = Boolean(loaded && userId && areGuildDocumentsReady);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- applies guild timer lists after the legacy import has used the local lists
  useEffect(() => {
    if (!canProjectGuilds || !guildDocuments) return;
    const current = readGuildDocuments(guildIds) ?? guildDocuments;

    for (const guildId of guildIds) {
      const guild = current.guilds[guildId];

      if (!guild) continue;
      setGuildTimerLists(
        guildId,
        selectSettingsValue(guild, "timers.hiddenTimers"),
        selectSettingsValue(guild, "timers.pinnedTimers"),
      );
    }
  }, [canProjectGuilds, guildDocuments, guildIds]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- seeds the server settings documents from local settings once per account
  useEffect(() => {
    if (
      !gameInitialized ||
      !accountId ||
      !loaded ||
      !areGuildsLoaded ||
      areGuildsFetching ||
      seededAccountsRef.current.has(accountId)
    ) {
      return;
    }

    const current = readCurrentSettingsDocuments() ?? loaded;

    const needsNotifications =
      selectSettingsSource(current, "notifications.presentation") === "DEFAULT";

    const needsDetector =
      selectSettingsSource(current, "gameData.detector") === "DEFAULT";

    if (!needsNotifications && !needsDetector) return;
    seededAccountsRef.current.add(accountId);

    if (needsNotifications) {
      enqueueSettingsPatch({
        domain: "notifications",
        scopeType: "GAME_ACCOUNT",
        onlyIfDefault: true,
        set: { presentation: createNotificationsSettings(guildIds) },
      });
    }

    if (needsDetector) {
      enqueueSettingsPatch({
        domain: "gameData",
        scopeType: "GAME_ACCOUNT",
        onlyIfDefault: true,
        set: { detector: createDetectorSettings() },
      });
    }
  }, [
    accountId,
    areGuildsLoaded,
    areGuildsFetching,
    loaded,
    gameInitialized,
    guildIds,
  ]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- flushes NPC detections held until the account settings loaded
  useEffect(() => {
    if (!gameInitialized || !accountId || !documents.isFetched) return;
    npcsDetectionProcessor.flushPending(accountId);
  }, [accountId, documents.isFetched, gameInitialized]);
};
