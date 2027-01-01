import { storageKey } from "@/lib/storage-key";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSettingsStore } from "./settings.store";

const character = { accountId: "202", characterId: "101" };

const SETTINGS_STORAGE_KEY = storageKey("ll:settings:state");

const loadSettingsStore = async () => {
  vi.resetModules();

  return (await import("./settings.store")).useSettingsStore;
};

describe("useSettingsStore", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useSettingsStore.setState(useSettingsStore.getInitialState(), true);
    localStorage.removeItem(SETTINGS_STORAGE_KEY);
  });

  it("restores a stored version 6 payload over the defaults", async () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        state: {
          animationEffectsEnabled: false,
          mapAuras: "nearby",
          masterVolume: 0.3,
          worldByGuildId: { "guild-1": "tempest" },
        },
        version: 6,
      }),
    );

    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState()).toMatchObject({
      animationEffectsEnabled: false,
      mapAuras: "nearby",
      mobileUiMode: "off",
      masterVolume: 0.3,
      soundsMuted: false,
      lootDebugLoggingEnabled: false,
      worldByGuildId: { "guild-1": "tempest" },
      guildIdByCharId: {},
    });
  });

  it("recovers valid fields from a damaged record and keeps its actions usable", async () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        version: 6,
        state: {
          mapAuras: "invalid",
          masterVolume: -5,
          soundsMuted: true,
          lootDebugLoggingEnabled: "false",
          allowWorldSelection: "false",
          guildIdByCharId: null,
          worldByGuildId: { first: "tempest", second: false },
          setMasterVolume: null,
        },
      }),
    );

    const store = await loadSettingsStore();
    expect(store.getState()).toMatchObject({
      mapAuras: "auto",
      masterVolume: 0.5,
      soundsMuted: true,
      lootDebugLoggingEnabled: false,
      allowWorldSelection: false,
      guildIdByCharId: {},
      worldByGuildId: { first: "tempest" },
    });

    store.getState().setMasterVolume(0.7);
    const reloaded = await loadSettingsStore();
    expect(reloaded.getState().masterVolume).toBe(0.7);
    expect(reloaded.getState().soundsMuted).toBe(true);
    expect(reloaded.getState().worldByGuildId).toEqual({ first: "tempest" });
  });

  it("leaves a newer settings version intact after a local change", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const future = JSON.stringify({ version: 7, state: { newOption: true } });
    localStorage.setItem(SETTINGS_STORAGE_KEY, future);
    const store = await loadSettingsStore();

    store.getState().toggleSoundsMuted();
    expect(store.getState().soundsMuted).toBe(true);
    expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toBe(future);
  });

  it("keeps the defaults when the stored payload has an older version", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ state: { masterVolume: 0.3 }, version: 5 }),
    );

    await useSettingsStore.persist.rehydrate();

    expect(useSettingsStore.getState()).toMatchObject({
      animationEffectsEnabled: true,
      mapAuras: "auto",
      masterVolume: 0.5,
      soundsMuted: false,
    });
  });

  it("keeps auras and animations disabled after another tab changes volume", async () => {
    useSettingsStore.getState().setMapAuras("all");
    const otherTab = await loadSettingsStore();

    useSettingsStore.getState().setMapAuras("off");
    useSettingsStore.getState().toggleAnimationEffects();
    otherTab.getState().setMasterVolume(0.4);
    otherTab.getState().setMasterVolume(0.3);

    const reloaded = await loadSettingsStore();
    expect(reloaded.getState()).toMatchObject({
      mapAuras: "off",
      animationEffectsEnabled: false,
      masterVolume: 0.3,
    });
  });

  it("keeps the latest explicit aura choice when an older tab saves again", async () => {
    const otherTab = await loadSettingsStore();

    useSettingsStore.getState().setMapAuras("off");
    useSettingsStore.getState().setMasterVolume(0.7);
    otherTab.getState().setMapAuras("all");
    useSettingsStore.getState().toggleSoundsMuted();

    const reloaded = await loadSettingsStore();
    expect(reloaded.getState()).toMatchObject({
      mapAuras: "all",
      masterVolume: 0.7,
      soundsMuted: true,
    });
  });

  it("clamps device-local master volume", () => {
    useSettingsStore.getState().setMasterVolume(2);
    expect(useSettingsStore.getState().masterVolume).toBe(1);

    useSettingsStore.getState().setMasterVolume(-1);
    expect(useSettingsStore.getState().masterVolume).toBe(0);
  });

  it("persists loot debug logging in settings storage", () => {
    useSettingsStore.getState().setLootDebugLoggingEnabled(true);

    const storedSettings = JSON.parse(
      localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "{}",
    );

    expect(storedSettings.state?.lootDebugLoggingEnabled).toBe(true);
  });

  it("toggles animation effects", () => {
    useSettingsStore.getState().toggleAnimationEffects();

    expect(useSettingsStore.getState().animationEffectsEnabled).toBe(false);

    useSettingsStore.getState().toggleAnimationEffects();

    expect(useSettingsStore.getState().animationEffectsEnabled).toBe(true);
  });

  it("persists animation effects in settings storage", () => {
    useSettingsStore.getState().toggleAnimationEffects();

    const storedSettings = JSON.parse(
      localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "{}",
    );

    expect(storedSettings.state?.animationEffectsEnabled).toBe(false);
  });

  it("persists mobile UI mode in settings storage", () => {
    useSettingsStore.getState().setMobileUiMode("on");

    const storedSettings = JSON.parse(
      localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "{}",
    );

    expect(storedSettings.state?.mobileUiMode).toBe("on");
  });

  it("migrates a legacy selection only once and keeps each account and guild independent across reloads", async () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        version: 6,
        state: {
          guildIdByCharId: { "101": "second", "102": "all" },
          worldByGuildId: { second: "tempest" },
        },
      }),
    );
    const first = await loadSettingsStore();
    first.getState().ensureGuildId(character, ["first", "second"]);

    const other = await loadSettingsStore();
    other
      .getState()
      .ensureGuildId({ accountId: "303", characterId: "101" }, [
        "first",
        "second",
      ]);
    other.getState().setWorld("first", "luvia");
    other.getState().toggleSoundsMuted();

    const reloaded = await loadSettingsStore();
    expect(reloaded.getState().guildIdByCharId).toEqual({
      "202:101": "second",
      "303:101": "first",
      "102": "all",
    });
    expect(reloaded.getState().worldByGuildId).toEqual({
      first: "luvia",
      second: "tempest",
    });
  });

  it("uses the first accessible guild when the current selection is missing", () => {
    useSettingsStore
      .getState()
      .ensureGuildId(character, ["guild-2", "guild-1"]);

    expect(useSettingsStore.getState()).toMatchObject({
      guildIdByCharId: { "202:101": "guild-2" },
    });
  });

  it("replaces an inaccessible guild without changing other characters", () => {
    useSettingsStore.setState({
      guildIdByCharId: {
        "101": "missing-guild",
        "character-2": "guild-3",
      },
    });

    useSettingsStore
      .getState()
      .ensureGuildId(character, ["guild-1", "guild-2"]);

    expect(useSettingsStore.getState().guildIdByCharId).toEqual({
      "202:101": "guild-1",
      "character-2": "guild-3",
    });
  });

  it.each(["all", "guild-2"])(
    "preserves the valid %s selection",
    (selectedGuildId) => {
      useSettingsStore.setState({
        guildIdByCharId: { "101": selectedGuildId },
      });

      useSettingsStore
        .getState()
        .ensureGuildId(character, ["guild-1", "guild-2"]);

      expect(useSettingsStore.getState().guildIdByCharId["202:101"]).toBe(
        selectedGuildId,
      );
    },
  );

  it("does not create a selection without accessible guilds", () => {
    useSettingsStore.getState().ensureGuildId(character, []);

    expect(useSettingsStore.getState().guildIdByCharId).toEqual({});
  });
});
