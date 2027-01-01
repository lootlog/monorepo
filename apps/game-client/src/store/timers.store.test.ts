import { beforeEach, describe, expect, it, vi } from "vitest";
import { applySettingsPatch } from "@lootlog/domain/settings-resolver";
import type { CustomTimerColor } from "@lootlog/schema/timer-settings";
import { settingsPatchQueue } from "@/lib/settings-persistence/settings-patch-client";
import type { SettingsOperation } from "@/lib/settings-persistence/settings-documents";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import { getCharacterFilterKey } from "@/lib/character-filter-scope";
import { NpcType } from "@/api/npcs.api";
import { TIMERS_STORAGE_KEY, useTimersStore } from "./timers.store";

describe("timers.store", () => {
  const operations: SettingsOperation[] = [];

  const patchesFor = (domain: "timers" | "appearance") =>
    operations.flatMap((operation) =>
      operation.domain === domain
        ? [{ set: operation.set, unset: operation.unset }]
        : [],
    );

  beforeEach(() => {
    operations.length = 0;
    const harness = createGuildPreferencesTest();
    harness.request.mockImplementation((_, init) => {
      operations.push(...JSON.parse(String(init?.body)).operations);

      return harness.respondWithSettings();
    });
    window.localStorage.removeItem(TIMERS_STORAGE_KEY);
    useTimersStore.setState(useTimersStore.getInitialState(), true);
  });

  it("defaults old stored appearance to modern even after legacy was enabled", async () => {
    expect(
      useTimersStore.getInitialState().displayConfig.legacyAppearance,
    ).toBe(false);
    useTimersStore.getState().setDisplayConfig({
      ...useTimersStore.getState().displayConfig,
      legacyAppearance: true,
    });
    localStorage.setItem(
      TIMERS_STORAGE_KEY,
      JSON.stringify({
        version: 6,
        state: { displayConfig: { fontSize: 14 } },
      }),
    );
    await useTimersStore.persist.rehydrate();
    expect(useTimersStore.getState().displayConfig).toMatchObject({
      legacyAppearance: false,
      fontSize: 14,
    });
  });

  it("shows event hero timers where heroes showed, and Hero Tracker timers in every stored filter", async () => {
    const filter = (selectedNpcTypes: string[]) => ({
      minLvl: 0,
      maxLvl: 300,
      selectedNpcTypes,
      selectedColors: [],
      selectedLists: [],
    });

    localStorage.setItem(
      TIMERS_STORAGE_KEY,
      JSON.stringify({
        version: 7,
        state: {
          timersFilters: {
            heroes: filter(["HERO", "TITAN"]),
            titans: filter(["TITAN"]),
          },
        },
      }),
    );
    await useTimersStore.persist.rehydrate();

    const { timersFilters } = useTimersStore.getState();

    expect(timersFilters.heroes?.selectedNpcTypes).toEqual([
      "HERO",
      "TITAN",
      "EVENT_HERO",
      "HERO_TRACKER",
    ]);
    expect(timersFilters.titans?.selectedNpcTypes).toEqual([
      "TITAN",
      "HERO_TRACKER",
    ]);
  });

  it("adds Hero Trackers to a version 8 filter without restoring hidden event heroes", async () => {
    localStorage.setItem(
      TIMERS_STORAGE_KEY,
      JSON.stringify({
        version: 8,
        state: {
          timersFilters: {
            heroes: {
              minLvl: 0,
              maxLvl: 300,
              selectedNpcTypes: ["HERO", "TITAN"],
              selectedColors: [],
              selectedLists: [],
            },
          },
        },
      }),
    );
    await useTimersStore.persist.rehydrate();

    expect(
      useTimersStore.getState().timersFilters.heroes?.selectedNpcTypes,
    ).toEqual(["HERO", "TITAN", "HERO_TRACKER"]);
  });

  it.each([true, false])(
    "persists and syncs legacy appearance %s without changing colors",
    async (legacyAppearance) => {
      const colors = { Tanroth: "red" };
      useTimersStore.setState({
        timersColors: colors,
        displayConfig: {
          ...useTimersStore.getState().displayConfig,
          legacyAppearance: !legacyAppearance,
        },
      });

      const displayConfig = {
        ...useTimersStore.getState().displayConfig,
        legacyAppearance,
      };

      useTimersStore.getState().setDisplayConfig(displayConfig);
      await settingsPatchQueue.flush();
      expect(patchesFor("appearance").at(-1)?.set).toEqual({
        timers: { displayConfig: { legacyAppearance } },
      });
      expect(useTimersStore.getState().timersColors).toEqual(colors);
      await useTimersStore.persist.rehydrate();
      expect(useTimersStore.getState().displayConfig).toEqual(displayConfig);
      expect(useTimersStore.getState().timersColors).toEqual(colors);
    },
  );

  it("deduplicates hidden and pinned timers", async () => {
    const store = useTimersStore.getState();

    store.hideTimer("guild-1", "timer-1");
    store.hideTimer("guild-1", "timer-1");
    store.pinTimer("guild-1", "timer-7");
    store.pinTimer("guild-1", "timer-7");

    await settingsPatchQueue.flush();
    expect(useTimersStore.getState().hiddenTimers).toEqual({
      "guild-1": ["timer-1"],
    });
    expect(useTimersStore.getState().pinnedTimers).toEqual({
      "guild-1": ["timer-7"],
    });
    expect(operations.at(-1)).toMatchObject({
      domain: "timers",
      scope: { type: "GUILD", id: "guild-1" },
      set: { hiddenTimers: ["timer-1"], pinnedTimers: ["timer-7"] },
      unset: [],
    });
  });

  it("reveals and unpins timers", () => {
    useTimersStore.setState({
      hiddenTimers: {
        "guild-1": ["timer-1", "timer-2"],
      },
      pinnedTimers: {
        "guild-1": ["timer-7", "timer-8"],
      },
    });

    const store = useTimersStore.getState();
    store.revealTimer("guild-1", "timer-1");
    store.unpinTimer("guild-1", "timer-8");

    expect(useTimersStore.getState().hiddenTimers["guild-1"]).toEqual([
      "timer-2",
    ]);
    expect(useTimersStore.getState().pinnedTimers["guild-1"]).toEqual([
      "timer-7",
    ]);
  });

  it("saves only edited global settings and keeps character filters local", async () => {
    const nextGeneralConfig = {
      removeTimerAfterMs: 45000,
      timersGrouping: false,
      timersUnderBag: true,
      countdownMode: "min" as const,
      compactView: true,
    };

    const nextDisplayConfig = {
      legacyAppearance: true,
      showType: false,
      showLevel: true,
      fontSize: 13,
      minColumnWidth: 180,
      singleTimerDisplayMode: "column" as const,
    };

    const store = useTimersStore.getState();
    store.setGeneralConfig(nextGeneralConfig);
    store.setDisplayConfig(nextDisplayConfig);
    store.setTimersSortOrder("desc");
    store.setTimersFilters("character", "global", {
      minLvl: 50,
      maxLvl: 150,
      selectedNpcTypes: [NpcType.HERO],
      selectedColors: ["custom-1"],
      selectedLists: [],
    });

    expect(useTimersStore.getState()).toMatchObject({
      generalConfig: nextGeneralConfig,
      displayConfig: nextDisplayConfig,
      timersSortOrder: "desc",
      timersFilters: {
        [getCharacterFilterKey("character", "global")]: {
          minLvl: 50,
          maxLvl: 150,
          selectedNpcTypes: [NpcType.HERO],
          selectedColors: ["custom-1"],
        },
      },
    });
    expect(useTimersStore.getState().updatedAt).toEqual(expect.any(Number));
    await settingsPatchQueue.flush();
    expect(patchesFor("timers").map((patch) => patch.set)).toEqual([
      {
        generalConfig: {
          removeTimerAfterMs: 45000,
          timersUnderBag: true,
          countdownMode: "min",
          compactView: true,
        },
        timersSortOrder: "desc",
      },
    ]);
    expect(patchesFor("appearance").map((patch) => patch.set)).toEqual([
      { timers: { displayConfig: nextDisplayConfig } },
    ]);
  });

  it("updates always visible expired timers only in the selected world", async () => {
    useTimersStore.setState({
      alwaysVisibleExpiredTimers: { other: ["stale"] },
    });
    const store = useTimersStore.getState();

    store.setExpiredTimerAlwaysVisible("experimental", "123:test-boss", true);
    store.setExpiredTimerAlwaysVisible("experimental", "123:test-boss", true);
    await settingsPatchQueue.flush();
    store.setExpiredTimerAlwaysVisible("experimental", "123:test-boss", false);
    await settingsPatchQueue.flush();

    expect(useTimersStore.getState().alwaysVisibleExpiredTimers).toEqual({
      other: ["stale"],
      experimental: [],
    });
    expect(patchesFor("timers").map((patch) => patch.set)).toEqual([
      { alwaysVisibleExpiredTimers: { experimental: ["123:test-boss"] } },
      { alwaysVisibleExpiredTimers: { experimental: [] } },
    ]);
  });

  it("deletes custom colors and clears matching timer assignments", async () => {
    const customColor: CustomTimerColor = {
      id: "custom-1",
      name: "Custom red",
      borderColor: "#f00",
      backgroundColor: "#fee",
    };

    useTimersStore.setState({
      customColors: {
        "custom-1": customColor,
      },
      timersColors: {
        Tanroth: "custom-1",
        Heros: "default-1",
      },
    });

    useTimersStore.getState().deleteCustomColor("custom-1");
    await settingsPatchQueue.flush();

    expect(useTimersStore.getState().customColors).toEqual({});
    expect(useTimersStore.getState().timersColors).toEqual({
      Tanroth: undefined,
      Heros: "default-1",
    });
    expect(patchesFor("appearance").at(-1)).toEqual({
      set: {},
      unset: ["timers.customColors.custom-1", "timers.timersColors.Tanroth"],
    });
  });

  it("hides default colors and restores them together with metadata cleanup", async () => {
    useTimersStore.setState({
      timersColors: {
        Tanroth: "default-1",
        Heros: "custom-1",
      },
      hiddenDefaultColors: [],
      defaultColorNames: {
        "default-1": "Bosses",
      },
      overriddenDefaultColors: {
        "default-1": {
          borderColor: "#111",
          backgroundColor: "#222",
        },
      },
    });

    useTimersStore.getState().deleteDefaultColor("default-1");
    await settingsPatchQueue.flush();

    expect(useTimersStore.getState().hiddenDefaultColors).toEqual([
      "default-1",
    ]);
    expect(useTimersStore.getState().timersColors).toEqual({
      Tanroth: undefined,
      Heros: "custom-1",
    });

    useTimersStore.getState().restoreDefaultColor("default-1");
    await settingsPatchQueue.flush();

    expect(useTimersStore.getState().hiddenDefaultColors).toEqual([]);
    expect(useTimersStore.getState().defaultColorNames).toEqual({});
    expect(useTimersStore.getState().overriddenDefaultColors).toEqual({});
    expect(patchesFor("appearance").at(-1)).toEqual({
      set: {
        timers: {
          hiddenDefaultColors: [],
        },
      },
      unset: [
        "timers.defaultColorNames.default-1",
        "timers.overriddenDefaultColors.default-1",
      ],
    });
  });

  it("resets a visible default color without hiding it", async () => {
    useTimersStore.setState({
      hiddenDefaultColors: [],
      defaultColorNames: { red: "Alarm" },
      overriddenDefaultColors: {
        red: {
          borderColor: "#111111",
          backgroundColor: "#22222233",
        },
      },
    });

    useTimersStore.getState().resetDefaultColor("red");
    await settingsPatchQueue.flush();

    expect(useTimersStore.getState().hiddenDefaultColors).toEqual([]);
    expect(useTimersStore.getState().defaultColorNames).toEqual({});
    expect(useTimersStore.getState().overriddenDefaultColors).toEqual({});
    expect(patchesFor("appearance").at(-1)).toEqual({
      set: {},
      unset: [
        "timers.defaultColorNames.red",
        "timers.overriddenDefaultColors.red",
      ],
    });
  });

  it("renames a list without overwriting membership and vice versa", async () => {
    const e2 = { id: "e2", name: "E2", npcNames: ["Kic"] };
    const heroes = { id: "heroes", name: "Herosi", npcNames: ["Tanroth"] };

    useTimersStore.setState({ customLists: { e2, heroes } });

    const store = useTimersStore.getState();
    store.renameCustomList("e2", "E2 event");
    await settingsPatchQueue.flush();
    expect(operations.at(-1)?.set).toEqual({
      customLists: { e2: { name: "E2 event" } },
    });
    store.setTimerListMembership("e2", "Tanroth", true);
    await settingsPatchQueue.flush();

    const renamed = { ...e2, name: "E2 event", npcNames: ["Kic", "Tanroth"] };

    expect(patchesFor("timers").at(-1)).toEqual({
      set: { customLists: { e2: { npcNames: renamed.npcNames } } },
      unset: [],
    });

    store.setTimerListMembership("heroes", "Kic", true);
    store.deleteCustomList("heroes");
    await settingsPatchQueue.flush();

    expect(useTimersStore.getState().customLists).toEqual({ e2: renamed });
    expect(patchesFor("timers").at(-1)).toEqual({
      set: {},
      unset: ["customLists.heroes"],
    });
  });

  it("unsets colour map entries removed while other entries remain", async () => {
    useTimersStore.setState({
      customColors: {
        "custom-1": {
          id: "custom-1",
          name: "Bosses",
          borderColor: "#111111",
          backgroundColor: "#22222233",
        },
        "custom-2": {
          id: "custom-2",
          name: "Titans",
          borderColor: "#333333",
          backgroundColor: "#44444433",
        },
      },
      defaultColorNames: { red: "Alarm", green: "Safe" },
      overriddenDefaultColors: {
        red: { borderColor: "#111111", backgroundColor: "#22222233" },
        green: { borderColor: "#333333", backgroundColor: "#44444433" },
      },
    });

    useTimersStore.getState().resetDefaultColor("red");
    await settingsPatchQueue.flush();
    useTimersStore.getState().deleteCustomColor("custom-1");

    await settingsPatchQueue.flush();
    expect(patchesFor("appearance")).toEqual([
      {
        set: {},
        unset: [
          "timers.defaultColorNames.red",
          "timers.overriddenDefaultColors.red",
        ],
      },
      { set: {}, unset: ["timers.customColors.custom-1"] },
    ]);
  });

  it("allows removing the last assigned timer color without clearing assignments made in another browser", async () => {
    useTimersStore.setState({ timersColors: { Tanroth: "red" } });
    useTimersStore.getState().setTimerColor("Tanroth");
    await settingsPatchQueue.flush();
    const [operation] = operations;

    if (!operation) throw new Error("Missing timer color deletion");
    expect(
      applySettingsPatch({
        ...operation,
        currentOverrides: {
          timers: { timersColors: { Tanroth: "red", Kic: "blue" } },
        },
      }),
    ).toEqual({ timers: { timersColors: { Kic: "blue" } } });
  });

  it("preserves concurrent edits to another property of the same timer color", async () => {
    const red = {
      id: "red",
      name: "Bosses",
      borderColor: "#111111",
      backgroundColor: "#22222233",
    };

    useTimersStore.setState({ customColors: { red } });
    useTimersStore.getState().setCustomColor({ ...red, name: "Titans" });
    await settingsPatchQueue.flush();
    expect(operations.at(-1)?.set).toEqual({
      timers: { customColors: { red: { name: "Titans" } } },
    });
  });

  it("does not rewrite stored settings while typing a search", () => {
    const setItem = vi.spyOn(window.localStorage, "setItem");
    const store = useTimersStore.getState();

    const timerWrites = () =>
      setItem.mock.calls.filter(([key]) => key === TIMERS_STORAGE_KEY);

    store.setTimerFiltersSearchText("t");
    setItem.mockClear();
    store.setTimerFiltersSearchText("ta");
    store.setTimerFiltersSearchText("tan");

    expect(timerWrites()).toHaveLength(0);

    store.setTimersSortOrder("desc");

    expect(timerWrites()).toHaveLength(1);
    expect(
      JSON.parse(window.localStorage.getItem(TIMERS_STORAGE_KEY) ?? "null")
        .state.timersSortOrder,
    ).toBe("desc");
  });

  it("persists only the partialized timer state", () => {
    const store = useTimersStore.getState();
    store.setGeneralConfig({
      removeTimerAfterMs: 60000,
      timersGrouping: true,
      timersUnderBag: false,
      countdownMode: "max",
      compactView: true,
    });
    store.setTimerFiltersSearchText("tanroth");

    const persistedState = JSON.parse(
      window.localStorage.getItem(TIMERS_STORAGE_KEY) ?? "null",
    );

    expect(persistedState.version).toBe(9);
    expect(persistedState.state.generalConfig).toEqual({
      removeTimerAfterMs: 60000,
      timersGrouping: true,
      timersUnderBag: false,
      countdownMode: "max",
      compactView: true,
    });
    expect(persistedState.state.timerFiltersSearchText).toBeUndefined();
  });
});
