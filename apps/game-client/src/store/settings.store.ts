import {
  clamp,
  isBoolean,
  isString,
  isPlainObject,
  omit,
  pick,
  pickBy,
} from "es-toolkit";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { MapAuraMode } from "@lootlog/schema/character-aura";
import {
  DEVICE_SETTINGS_CATALOG,
  getCharacterSettingsScopeId,
  type MobileUiMode,
} from "@lootlog/domain/settings-documents";
import {
  getSelectedLootlogGuildId,
  type GuildSelectionCharacter,
} from "@/lib/selected-lootlog-guild";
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
  ensureGuildId: (
    character: GuildSelectionCharacter,
    orderedGuildIds: string[],
  ) => void;
  setGuildId: (character: GuildSelectionCharacter, guildId: string) => void;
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

const disabledByDefault = {
  defaultValue: false,
  isValid: isBoolean,
};

const localSettings = {
  ...DEVICE_SETTINGS_CATALOG,
  lootDebugLoggingEnabled: disabledByDefault,
  allowWorldSelection: disabledByDefault,
};

const isSelection = (entry: [string, unknown]): entry is [string, string] =>
  entry[0] !== "" && isString(entry[1]) && entry[1] !== "";

const mergeDeviceSettings = (
  state: StoredSettings,
  previous?: StoredSettings,
) => {
  const raw = localStorage.getItem(STORAGE_KEY);

  if (!raw) return state;

  let stored: unknown;

  try {
    stored = JSON.parse(raw);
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
    localSettings,
    (setting, key) =>
      state[key] !== latest[key] &&
      state[key] ===
        (setting.isValid(previous?.[key])
          ? previous?.[key]
          : setting.defaultValue) &&
      setting.isValid(latest[key]),
  );

  return { ...latest, ...state, ...pick(latest, Object.keys(unchanged)) };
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
      ensureGuildId: (character, orderedGuildIds) => {
        const guildId = getSelectedLootlogGuildId(
          get().guildIdByCharId,
          character,
        );

        const selected =
          guildId && (guildId === "all" || orderedGuildIds.includes(guildId))
            ? guildId
            : orderedGuildIds[0];

        if (selected) get().setGuildId(character, selected);
      },
      setGuildId: ({ accountId, characterId }, guildId) => {
        const scope = getCharacterSettingsScopeId(accountId, characterId);
        const current = get().guildIdByCharId;

        if (current[scope] === guildId && !current[characterId]) return;

        const { [characterId]: _legacy, ...others } = current;
        set({ guildIdByCharId: { ...others, [scope]: guildId } });
      },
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
      merge: (stored, current) => {
        if (!isPlainObject(stored)) return current;

        const valid = pickBy(localSettings, (setting, key) =>
          setting.isValid(stored[key]),
        );

        return {
          ...current,
          ...pick(stored, Object.keys(valid)),
          guildIdByCharId: isPlainObject(stored.guildIdByCharId)
            ? Object.fromEntries(
                Object.entries(stored.guildIdByCharId).filter(isSelection),
              )
            : current.guildIdByCharId,
          worldByGuildId: isPlainObject(stored.worldByGuildId)
            ? Object.fromEntries(
                Object.entries(stored.worldByGuildId).filter(isSelection),
              )
            : current.worldByGuildId,
        };
      },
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
