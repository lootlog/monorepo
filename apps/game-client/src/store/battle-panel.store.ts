import {
  PVP_ICON_TYPES,
  type PvpPreferences,
  type SettingsCatalogValue,
} from "@lootlog/domain/settings-documents";
import { areSettingsValuesEqual } from "@/lib/settings-persistence/settings-documents";
import { isBoolean, isPlainObject } from "es-toolkit";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { createChangedOnlyStorage } from "./changed-only-storage";
import { storageKey } from "@/lib/storage-key";
import { enqueueSettingsPatch } from "@/lib/settings-persistence/settings-patch-client";

const STORAGE_KEY = storageKey("ll:battle-panel:state");

const defaults: PvpPreferences = {
  summaryEnabled: true,
  expanded: false,
  autoCloseSeconds: 15,
  duels: true,
  groups: true,
  abyss: true,
  period: "all",
  tooltipEnabled: true,
  mapEnabled: false,
  whoEnabled: false,
  mapIcons: PVP_ICON_TYPES,
  whoIcons: PVP_ICON_TYPES,
};

interface BattlePanelState {
  pvp: PvpPreferences;
  updatePvp: (patch: Partial<PvpPreferences>) => void;
  isBattleCollectionEnabled: boolean;
  setBattleCollectionEnabled: (enabled: boolean) => void;
  hydratePvp: (settings: SettingsCatalogValue<"gameData.pvp">) => void;
  toggleBattleCollection: () => void;
}

export const useBattlePanelStore = create<BattlePanelState>()(
  persist(
    (set, get) => ({
      isBattleCollectionEnabled: false,
      pvp: defaults,
      setBattleCollectionEnabled: (isBattleCollectionEnabled) => {
        if (get().isBattleCollectionEnabled === isBattleCollectionEnabled) {
          return;
        }

        set({ isBattleCollectionEnabled });
      },
      hydratePvp: (settings) => {
        const pvp = { ...defaults, ...settings };

        if (!areSettingsValuesEqual(get().pvp, pvp)) set({ pvp });
      },
      updatePvp: (patch) => {
        set({ pvp: { ...get().pvp, ...patch } });
        enqueueSettingsPatch({
          domain: "gameData",
          scopeType: "CHARACTER",
          set: { pvp: patch },
        });
      },
      toggleBattleCollection: () => {
        const isBattleCollectionEnabled = !get().isBattleCollectionEnabled;
        set({ isBattleCollectionEnabled });
        enqueueSettingsPatch({
          domain: "gameData",
          scopeType: "CHARACTER",
          set: { battlePanel: { isBattleCollectionEnabled } },
        });
      },
    }),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({
        isBattleCollectionEnabled: state.isBattleCollectionEnabled,
      }),
      storage: createChangedOnlyStorage(createJSONStorage(() => localStorage)),
      merge: (stored, current) =>
        isPlainObject(stored) && isBoolean(stored.isBattleCollectionEnabled)
          ? {
              ...current,
              isBattleCollectionEnabled: stored.isBattleCollectionEnabled,
            }
          : current,
      version: 1,
    },
  ),
);
