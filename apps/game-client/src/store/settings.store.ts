import { clamp, isPlainObject, omit, pick, pickBy } from "es-toolkit";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { MapAuraMode } from "@lootlog/schema/character-aura";
import {
  DEVICE_SETTINGS_CATALOG,
  type MobileUiMode,
} from "@lootlog/domain/settings-documents";
import { storageKey } from "@/lib/storage-key";
import { createChangedOnlyStorage } from "./changed-only-storage";
import { enqueueSettingsPatch } from "@/lib/settings-persistence/settings-patch-client";

const STORAGE_KEY = storageKey("ll:settings:state");

const STORAGE_VERSION = 6;

const {
  animationEffectsEnabled: animationEffectsSetting,
  mapAuras: mapAurasSetting,
  mobileUiMode: mobileUiModeSetting,
  masterVolume: masterVolumeSetting,
  soundsMuted: soundsMutedSetting,
  wrappedTitlesShown: wrappedTitlesShownSetting,
} = DEVICE_SETTINGS_CATALOG;

interface StoredSettings {
  animationEffectsEnabled: boolean;
  mapAuras: MapAuraMode;
  mobileUiMode: MobileUiMode;
  lootDebugLoggingEnabled: boolean;
  masterVolume: number;
  soundsMuted: boolean;
  wrappedTitlesShown: boolean;
  allowWorldSelection?: boolean;
  worldByGuildId: Record<string, string>;
  guildIdByCharId: Record<string, string>;
}

interface SettingsState extends StoredSettings {
  ensureGuildId: (charId: string, orderedGuildIds: string[]) => void;
  setGuildId: (charId: string, guildId: string) => void;
  setLootDebugLoggingEnabled: (enabled: boolean) => void;
  setMapAuras: (mode: MapAuraMode) => void;
  setMobileUiMode: (mode: MobileUiMode) => void;
  setMasterVolume: (volume: number) => void;
  setWorld: (guildId: string, world: string | undefined) => void;
  toggleAnimationEffects: () => void;
  setAllowWorldSelection: (enabled: boolean) => void;
  toggleAllowWorldSelection: () => void;
  toggleSoundsMuted: () => void;
  toggleWrappedTitlesShown: () => void;
}

const mergeDeviceSettings = (
  state: StoredSettings,
  previous?: StoredSettings,
) => {
  let stored: unknown;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    stored = raw && JSON.parse(raw);
  } catch {
    return state;
  }

  if (
    !isPlainObject(stored) ||
    stored.version !== STORAGE_VERSION ||
    !isPlainObject(stored.state)
  ) {
    return state;
  }

  const latest = stored.state;

  const unchanged = pickBy(
    DEVICE_SETTINGS_CATALOG,
    (setting, key) =>
      state[key] !== latest[key] &&
      state[key] === (previous?.[key] ?? setting.defaultValue) &&
      setting.isValid(latest[key]),
  );

  return { ...state, ...pick(latest, Object.keys(unchanged)) };
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      animationEffectsEnabled: animationEffectsSetting.defaultValue,
      mapAuras: mapAurasSetting.defaultValue,
      mobileUiMode: mobileUiModeSetting.defaultValue,
      lootDebugLoggingEnabled: false,
      masterVolume: masterVolumeSetting.defaultValue,
      soundsMuted: soundsMutedSetting.defaultValue,
      wrappedTitlesShown: wrappedTitlesShownSetting.defaultValue,
      allowWorldSelection: false,
      worldByGuildId: {},
      guildIdByCharId: {},
      ensureGuildId: (charId, orderedGuildIds) => {
        set((state) => {
          const currentGuildId = state.guildIdByCharId[charId];

          const hasCurrentGuild =
            currentGuildId === "all" ||
            Boolean(currentGuildId && orderedGuildIds.includes(currentGuildId));

          const selectedGuildId = hasCurrentGuild
            ? currentGuildId
            : orderedGuildIds[0];

          if (!selectedGuildId) return state;

          if (hasCurrentGuild) return state;

          return {
            guildIdByCharId: {
              ...state.guildIdByCharId,
              [charId]: selectedGuildId,
            },
          };
        });
      },
      setGuildId: (charId, guildId) =>
        set((state) => ({
          guildIdByCharId: { ...state.guildIdByCharId, [charId]: guildId },
        })),
      setLootDebugLoggingEnabled: (lootDebugLoggingEnabled) => {
        set({ lootDebugLoggingEnabled });
      },
      setMapAuras: (mapAuras) => {
        set({ mapAuras });
      },
      setMobileUiMode: (mobileUiMode) => {
        set({ mobileUiMode });
      },
      setMasterVolume: (masterVolume) => {
        set({
          masterVolume: clamp(
            masterVolume,
            masterVolumeSetting.minimum,
            masterVolumeSetting.maximum,
          ),
        });
      },
      setWorld: (guildId, world) => {
        set((state) => ({
          worldByGuildId: world
            ? { ...state.worldByGuildId, [guildId]: world }
            : omit(state.worldByGuildId, [guildId]),
        }));
      },
      toggleAnimationEffects: () => {
        set((state) => ({
          animationEffectsEnabled: !state.animationEffectsEnabled,
        }));
      },
      setAllowWorldSelection: (allowWorldSelection) => {
        if (get().allowWorldSelection === allowWorldSelection) return;
        set({ allowWorldSelection });
      },
      toggleAllowWorldSelection: () => {
        const allowWorldSelection = !get().allowWorldSelection;
        set({ allowWorldSelection });
        enqueueSettingsPatch({
          domain: "general",
          set: { allowWorldSelection },
        });
      },
      toggleSoundsMuted: () => {
        set((state) => ({ soundsMuted: !state.soundsMuted }));
      },
      toggleWrappedTitlesShown: () => {
        set((state) => ({ wrappedTitlesShown: !state.wrappedTitlesShown }));
      },
    }),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({
        animationEffectsEnabled: state.animationEffectsEnabled,
        mapAuras: state.mapAuras,
        mobileUiMode: state.mobileUiMode,
        lootDebugLoggingEnabled: state.lootDebugLoggingEnabled,
        masterVolume: state.masterVolume,
        wrappedTitlesShown: state.wrappedTitlesShown,
        soundsMuted: state.soundsMuted,
        allowWorldSelection: state.allowWorldSelection,
        worldByGuildId: state.worldByGuildId,
        guildIdByCharId: state.guildIdByCharId,
      }),
      storage: createChangedOnlyStorage(
        createJSONStorage<StoredSettings>(() => localStorage),
        mergeDeviceSettings,
      ),
      version: STORAGE_VERSION,
    },
  ),
);
