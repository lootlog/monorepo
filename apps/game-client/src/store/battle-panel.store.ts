import {
  PVP_ICON_TYPES,
  type PvpPreferences,
  type SettingsCatalogValue,
} from "@lootlog/domain/settings-documents";
import { areSettingsValuesEqual } from "@/lib/settings-persistence/settings-documents";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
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
  hydrate: (settings: SettingsCatalogValue<"gameData.battlePanel">) => void;
  toggleBattleCollection: () => void;
}

export const useBattlePanelStore = create<BattlePanelState>()(
  persist(
    (set, get) => ({
      isBattleCollectionEnabled: false,
      pvp: defaults,
      hydrate: (settings) => {
        const isBattleCollectionEnabled =
          settings.isBattleCollectionEnabled ?? false;

        const pvp = { ...defaults, ...settings.pvp };

        if (
          get().isBattleCollectionEnabled !== isBattleCollectionEnabled ||
          !areSettingsValuesEqual(get().pvp, pvp)
        ) {
          set({ isBattleCollectionEnabled, pvp });
        }
      },
      updatePvp: (patch) => {
        set({ pvp: { ...get().pvp, ...patch } });
        enqueueSettingsPatch({
          domain: "gameData",
          scopeType: "CHARACTER",
          set: { battlePanel: { pvp: patch } },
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
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
);
