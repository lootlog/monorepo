import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SETTINGS_STORAGE_KEY = "lootlog-battle-hp-timeline-settings-v1";

const LEGACY_LAYERS_STORAGE_KEY = "lootlog-battle-timeline-layers-v2";

describe("useBattleHpTimelineSettingsStore", () => {
  beforeEach(() => {
    const values = new Map<string, string>();

    vi.stubGlobal("localStorage", {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    } satisfies Pick<Storage, "getItem" | "setItem" | "removeItem">);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("uses legacy layer settings when the new store has no persisted state", async () => {
    localStorage.setItem(
      LEGACY_LAYERS_STORAGE_KEY,
      JSON.stringify({ legendary: false, stun: true, damage: true }),
    );

    const { useBattleHpTimelineSettingsStore } =
      await import("./battle-hp-timeline-settings.store");

    const { layers } = useBattleHpTimelineSettingsStore.getState();

    expect(layers).toMatchObject({ legendary: false, stun: true });
    expect(layers).not.toHaveProperty("damage");
  });

  it("normalizes persisted layers and saves layer changes", async () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        state: { layers: { freeze: true, unknownLayer: true } },
        version: 1,
      }),
    );

    const { useBattleHpTimelineSettingsStore } =
      await import("./battle-hp-timeline-settings.store");

    const state = useBattleHpTimelineSettingsStore.getState();

    expect(state.layers).toMatchObject({ freeze: true, legendary: true });
    expect(state.layers).not.toHaveProperty("unknownLayer");

    state.setLayerVisibility("combo", true);

    const saved = JSON.parse(
      localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "null",
    );

    expect(saved).toMatchObject({
      state: { layers: { freeze: true, combo: true } },
    });
    expect(saved).not.toHaveProperty("state.layers.unknownLayer");
  });
});
