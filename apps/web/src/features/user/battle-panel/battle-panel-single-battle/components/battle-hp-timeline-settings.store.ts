import { Option, Schema } from "effect";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DEFAULT_BATTLE_HP_TIMELINE_LAYER_CONFIG,
  normalizeBattleHpTimelineLayerConfig,
  type BattleHpTimelineLayerConfig,
  type BattleHpTimelineLayerKey,
} from "./battle-hp-timeline-layers";
import {
  optionalOrUndefined,
  requiredWithFallback,
} from "@lootlog/schema/stored-value";

export const BATTLE_HP_TIMELINE_PLOT_HEIGHT_CLASS_NAME = "h-38.25";

type BattleHpTimelineSettingsState = {
  layers: BattleHpTimelineLayerConfig;
  resetLayers: () => void;
  setLayerVisibility: (key: BattleHpTimelineLayerKey, visible: boolean) => void;
};

const BATTLE_HP_TIMELINE_SETTINGS_STORAGE_KEY =
  "lootlog-battle-hp-timeline-settings-v1";

const LEGACY_BATTLE_HP_TIMELINE_LAYERS_STORAGE_KEY =
  "lootlog-battle-timeline-layers-v2";

const StoredLayers = Schema.Record(
  Schema.String,
  requiredWithFallback(Schema.UndefinedOr(Schema.Boolean), undefined),
);

const decodeStoredLayers = Schema.decodeUnknownOption(StoredLayers);

const decodeStoredSettings = Schema.decodeUnknownOption(
  Schema.Struct({
    layers: optionalOrUndefined(StoredLayers),
  }),
);

const readLegacyLayerConfig = () => {
  if (typeof localStorage === "undefined") return;

  const value = localStorage.getItem(
    LEGACY_BATTLE_HP_TIMELINE_LAYERS_STORAGE_KEY,
  );

  if (!value) return;

  try {
    return Option.getOrUndefined(decodeStoredLayers(JSON.parse(value)));
  } catch {}
};

export const useBattleHpTimelineSettingsStore =
  create<BattleHpTimelineSettingsState>()(
    persist(
      (set) => ({
        layers: normalizeBattleHpTimelineLayerConfig(readLegacyLayerConfig()),

        resetLayers: () =>
          set({ layers: DEFAULT_BATTLE_HP_TIMELINE_LAYER_CONFIG }),
        setLayerVisibility: (key, visible) =>
          set((state) => ({
            layers: {
              ...normalizeBattleHpTimelineLayerConfig(state.layers),
              [key]: visible,
            },
          })),
      }),
      {
        name: BATTLE_HP_TIMELINE_SETTINGS_STORAGE_KEY,
        storage: createJSONStorage(() => localStorage),
        version: 1,
        partialize: (state) => ({ layers: state.layers }),
        merge: (persistedState, currentState) => ({
          ...currentState,
          layers: normalizeBattleHpTimelineLayerConfig(
            Option.getOrUndefined(decodeStoredSettings(persistedState))
              ?.layers ?? currentState.layers,
          ),
        }),
      },
    ),
  );
