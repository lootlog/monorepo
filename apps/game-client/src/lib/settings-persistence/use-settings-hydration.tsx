import { recordKeys } from "@/utils/record-keys";
import { useEffect, useRef } from "react";
import { isObjectRecord } from "@lootlog/schema/records";
import { useAccessibleGuilds } from "@/hooks/api/use-accessible-guilds";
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
  hasStoredSettingsValue,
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

  const store = useTimersStore.getState();
  const updatedAt = documents.domains.timers?.updatedAt;

  const next: Partial<TimersProjection> = {
    generalConfig: { ...store.generalConfig, ...decoded.generalConfig },
    displayConfig: {
      ...store.displayConfig,
      ...decoded.displayConfig,
      legacyAppearance: decoded.displayConfig?.legacyAppearance ?? false,
    },
    alwaysVisibleExpiredTimers:
      decoded.alwaysVisibleExpiredTimers ?? store.alwaysVisibleExpiredTimers,
    timerFiltersEnabled:
      decoded.timerFiltersEnabled ?? store.timerFiltersEnabled,
    colorFiltersEnabled:
      decoded.colorFiltersEnabled ?? store.colorFiltersEnabled,
    timersSortOrder: decoded.timersSortOrder ?? store.timersSortOrder,
    customLists: decoded.customLists ?? store.customLists,
    customColors: decoded.customColors ?? store.customColors,
    timersColors: decoded.timersColors ?? store.timersColors,
    defaultColorNames: decoded.defaultColorNames ?? store.defaultColorNames,
    overriddenDefaultColors:
      decoded.overriddenDefaultColors ?? store.overriddenDefaultColors,
    hiddenDefaultColors:
      decoded.hiddenDefaultColors ?? store.hiddenDefaultColors,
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

const applyGuildTimerDocuments = (
  guildId: string,
  documents: SettingsDocuments,
) => {
  setGuildTimerLists(
    guildId,
    selectSettingsValue(documents, "timers.hiddenTimers"),
    selectSettingsValue(documents, "timers.pinnedTimers"),
  );
};

const applyProjections = (documents: SettingsDocuments) => {
  applyTimerDocuments(documents);

  if (hasStoredSettingsValue(documents, "controls.hotkeys")) {
    useHotkeysStore
      .getState()
      .applyBindings(
        migrateHotkeysState(
          { bindings: selectSettingsValue(documents, "controls.hotkeys") },
          8,
        ).bindings,
      );
  }

  if (hasStoredSettingsValue(documents, "general.allowWorldSelection")) {
    useSettingsStore
      .getState()
      .setAllowWorldSelection(
        selectSettingsValue(documents, "general.allowWorldSelection"),
      );
  }

  if (hasStoredSettingsValue(documents, "gameData.battlePanel")) {
    useBattlePanelStore
      .getState()
      .setBattleCollectionEnabled(
        selectSettingsValue(documents, "gameData.battlePanel")
          .isBattleCollectionEnabled ?? false,
      );
  }

  if (hasStoredSettingsValue(documents, "gameData.pvp")) {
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
  return {
    timers: readPersistedTimersState(),
    hotkeys: useHotkeysStore.getState().bindings,
    allowWorldSelection: useSettingsStore.getState().allowWorldSelection,
    battlePanel: {
      isBattleCollectionEnabled:
        useBattlePanelStore.getState().isBattleCollectionEnabled,
    },
  };
};

export const useSettingsHydration = () => {
  const gameInitialized = useGlobalStore(
    (state) => state.gameState.gameInitialized,
  );

  const accountId = useGameStore((state) => state.game?.hero.accountId);
  const characterId = useGameStore((state) => state.game?.hero.characterId);
  const documents = useSettingsDocuments();

  const {
    data: guilds,
    isFetched: areGuildsFetched,
    isFetching: areGuildsFetching,
  } = useAccessibleGuilds();

  const guildIds = getGuildIds(guilds);

  const guildDocumentsQuery = useGuildTimersDocuments(guildIds);
  const guildDocuments = guildDocumentsQuery.data;

  const areGuildDocumentsReady =
    guildIds.length === 0 || guildDocumentsQuery.isFetched;

  const importedRef = useRef(false);
  const seededAccountsRef = useRef<Set<string>>(new Set());

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- pagehide listener that flushes pending settings writes
  useEffect(() => flushSettingsOnPageHide(), []);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- imports the server settings documents into the settings stores once they load
  useEffect(() => {
    if (!documents.data || !areGuildsFetched || areGuildsFetching) return;

    if (!importedRef.current && areGuildDocumentsReady) {
      importedRef.current = true;

      const plan = planSettingsImport({
        documents: documents.data,
        guildDocuments,
        local: readLocalSnapshot(),
        done: readSettingsImportState().done,
        accessibleGuildIds: guildIds,
        hasCharacterScope: Boolean(accountId && characterId),
      });

      for (const patch of plan.patches) {
        enqueueSettingsPatch({
          ...patch,
          afterSave: () => markSettingsImportDone(patch.domain),
        });
      }

      for (const domain of plan.domains) {
        if (!plan.patches.some((patch) => patch.domain === domain)) {
          markSettingsImportDone(domain);
        }
      }
    }

    applyProjections(readCurrentSettingsDocuments() ?? documents.data);
  }, [
    accountId,
    areGuildDocumentsReady,
    areGuildsFetched,
    areGuildsFetching,
    characterId,
    documents.data,
    guildDocuments,
    guildIds,
  ]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- applies the guild timer documents to the timer settings stores
  useEffect(() => {
    if (!guildDocuments) return;

    for (const [guildId, documents] of Object.entries(guildDocuments.guilds)) {
      applyGuildTimerDocuments(guildId, documents);
    }
  }, [guildDocuments]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- seeds the server settings documents from local settings once per account
  useEffect(() => {
    if (
      !gameInitialized ||
      !accountId ||
      !documents.data ||
      !areGuildsFetched ||
      areGuildsFetching ||
      seededAccountsRef.current.has(accountId)
    ) {
      return;
    }

    const needsNotifications = !hasStoredSettingsValue(
      documents.data,
      "notifications.presentation",
    );

    const needsDetector = !hasStoredSettingsValue(
      documents.data,
      "gameData.detector",
    );

    if (!needsNotifications && !needsDetector) return;
    seededAccountsRef.current.add(accountId);

    if (needsNotifications) {
      enqueueSettingsPatch({
        domain: "notifications",
        scopeType: "GAME_ACCOUNT",
        set: { presentation: createNotificationsSettings(guildIds) },
      });
    }

    if (needsDetector) {
      enqueueSettingsPatch({
        domain: "gameData",
        scopeType: "GAME_ACCOUNT",
        set: { detector: createDetectorSettings() },
      });
    }
  }, [
    accountId,
    areGuildsFetched,
    areGuildsFetching,
    documents.data,
    gameInitialized,
    guildIds,
  ]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- flushes NPC detections held until the account settings loaded
  useEffect(() => {
    if (!gameInitialized || !accountId || !documents.isFetched) return;
    npcsDetectionProcessor.flushPending(accountId);
  }, [accountId, documents.isFetched, gameInitialized]);
};
