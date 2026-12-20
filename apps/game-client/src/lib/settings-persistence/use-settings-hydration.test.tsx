import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { SETTINGS_DOMAINS } from "@lootlog/schema/settings-documents";
import { getGetUserPreferencesUrl } from "@lootlog/client/main";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import {
  createSettingsDocuments,
  readSeededSettingsDocuments,
  seedSettingsDocuments,
} from "@/test/settings-documents-fixtures";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { npcsDetectionProcessor } from "@/processors/npcs-detection-processor";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import { useGlobalStore } from "@/store/global.store";
import { useTimersStore } from "@/store/timers.store";
import { markSettingsImportDone } from "./settings-import";
import {
  enqueueSettingsPatch,
  settingsPatchQueue,
  getCurrentSettingsDocumentsQueryKey,
} from "./settings-patch-client";
import { useSettingsDocuments } from "./use-settings-documents";
import {
  applyTimerDocuments,
  useSettingsHydration,
} from "./use-settings-hydration";

type Harness = ReturnType<typeof createGuildPreferencesTest>;

const patchBodies: string[] = [];

const patchKeepalive: Array<boolean | undefined> = [];

const respond = (harness: Harness) =>
  harness.request.mockImplementation((input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));

    if (url.pathname === getGetUserPreferencesUrl()) {
      return Promise.resolve(
        Response.json(harness.queryClient.getQueryData(harness.preferencesKey)),
      );
    }

    if (url.pathname === "/preferences/guilds") {
      const guildIds = url.searchParams.get("guildIds")?.split(",") ?? [];

      return Promise.resolve(
        Response.json({
          guilds: Object.fromEntries(
            guildIds.map((guildId) => [
              guildId,
              createSettingsDocuments(
                { "timers.hiddenTimers": [`hidden-${guildId}`] },
                { type: "GUILD", id: guildId },
              ),
            ]),
          ),
        }),
      );
    }

    if (url.pathname !== "/preferences") {
      throw new Error(`Unexpected HTTP request: ${url.pathname}`);
    }

    if (init?.method === "PATCH") {
      patchBodies.push(String(init.body));
      patchKeepalive.push(init.keepalive);

      return Promise.resolve(
        Response.json(readSeededSettingsDocuments(harness.queryClient)),
      );
    }

    return Promise.resolve(
      Response.json(readSeededSettingsDocuments(harness.queryClient)),
    );
  });

describe("useSettingsHydration", () => {
  let harness: Harness;

  beforeEach(() => {
    harness = createGuildPreferencesTest();
    patchBodies.length = 0;
    patchKeepalive.length = 0;
    settingsPatchQueue.reset();
    setTestRuntimeGame();
    useGlobalStore.setState({ gameState: { gameInitialized: true } });
    useTimersStore.setState(useTimersStore.getInitialState(), true);

    for (const domain of SETTINGS_DOMAINS) markSettingsImportDone(domain);
    respond(harness);
  });

  it("cancels the settings HTTP request when its last observer unmounts", async () => {
    harness.queryClient.removeQueries({
      queryKey: getCurrentSettingsDocumentsQueryKey(),
    });
    let signal: AbortSignal | null | undefined;
    harness.request.mockImplementation((_input, init) => {
      signal = init?.signal;

      return new Promise(() => {});
    });

    const { unmount } = renderHook(() => useSettingsDocuments(), {
      wrapper: harness.wrapper,
    });

    await waitFor(() => expect(signal).toBeInstanceOf(AbortSignal));
    expect(signal?.aborted).toBe(false);

    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it("resets legacy appearance when an older server document omits it", () => {
    useTimersStore.setState({
      displayConfig: {
        ...useTimersStore.getState().displayConfig,
        legacyAppearance: true,
      },
    });
    applyTimerDocuments(
      createSettingsDocuments({
        "appearance.timers.displayConfig": { fontSize: 14 },
      }),
    );
    expect(useTimersStore.getState().displayConfig).toMatchObject({
      legacyAppearance: false,
      fontSize: 14,
    });
  });

  it("keeps store identity when a refetched value only reorders its keys", () => {
    applyTimerDocuments(
      createSettingsDocuments({
        "appearance.timers.timersColors": { Tanroth: "red", Heros: "blue" },
      }),
    );

    const { timersColors } = useTimersStore.getState();

    applyTimerDocuments(
      createSettingsDocuments({
        "appearance.timers.timersColors": { Heros: "blue", Tanroth: "red" },
      }),
    );

    expect(useTimersStore.getState().timersColors).toBe(timersColors);
  });

  it.each([true, false])(
    "hydrates legacy appearance %s from server documents",
    (legacyAppearance) => {
      applyTimerDocuments(
        createSettingsDocuments({
          "appearance.timers.displayConfig": { legacyAppearance, fontSize: 14 },
        }),
      );
      expect(useTimersStore.getState().displayConfig).toMatchObject({
        legacyAppearance,
        fontSize: 14,
      });
    },
  );

  it("keeps collection and marker choices when disabling automatic PvP summaries", async () => {
    onTestFinished(() => {
      useBattlePanelStore.setState(useBattlePanelStore.getInitialState(), true);
    });
    seedSettingsDocuments(
      harness.queryClient,
      createSettingsDocuments(
        {
          "gameData.battlePanel": { isBattleCollectionEnabled: true },
          "gameData.pvp": { mapIcons: ["skull"], mapEnabled: true },
          "gameData.detector": {},
          "notifications.presentation": {},
        },
        { type: "CHARACTER", id: "1:2" },
      ),
    );
    renderHook(() => useSettingsHydration(), { wrapper: harness.wrapper });
    await waitFor(() =>
      expect(useBattlePanelStore.getState().pvp.mapEnabled).toBe(true),
    );
    await act(async () => {
      useBattlePanelStore.getState().updatePvp({ summaryEnabled: false });
      await settingsPatchQueue.flush();
    });
    expect(
      readSeededSettingsDocuments(harness.queryClient)?.domains.gameData
        ?.effective,
    ).toMatchObject({
      battlePanel: { isBattleCollectionEnabled: true },
      pvp: { summaryEnabled: false, mapEnabled: true, mapIcons: ["skull"] },
    });
    expect(useBattlePanelStore.getState().isBattleCollectionEnabled).toBe(true);
    expect(useBattlePanelStore.getState().pvp).toMatchObject({
      whoEnabled: false,
      summaryEnabled: false,
      period: "all",
    });
  });

  it("projects user and guild timer documents into the timers store", async () => {
    seedSettingsDocuments(
      harness.queryClient,
      createSettingsDocuments({
        "timers.generalConfig": {
          removeTimerAfterMs: 5_000,
          compactView: true,
        },
        "timers.hiddenTimers": ["global-hidden"],
        "appearance.timers.displayConfig": { fontSize: 15 },
        "gameData.detector": { HERO: { detect: false } },
        "notifications.presentation": {},
      }),
    );

    renderHook(() => useSettingsHydration(), { wrapper: harness.wrapper });

    await waitFor(() =>
      expect(useTimersStore.getState().hiddenTimers["guild-1"]).toEqual([
        "hidden-guild-1",
      ]),
    );
    expect(useTimersStore.getState().generalConfig).toMatchObject({
      removeTimerAfterMs: 5_000,
      compactView: true,
      timersGrouping: false,
    });
    expect(useTimersStore.getState().displayConfig.fontSize).toBe(15);
    expect(useTimersStore.getState().hiddenTimers.global).toEqual([
      "global-hidden",
    ]);
    expect(patchBodies).toEqual([]);

    const { generalConfig, displayConfig, hiddenTimers } =
      useTimersStore.getState();

    seedSettingsDocuments(
      harness.queryClient,
      structuredClone(readSeededSettingsDocuments(harness.queryClient)!),
    );
    await waitFor(() => expect(harness.queryClient.isFetching()).toBe(0));

    expect(useTimersStore.getState().generalConfig).toBe(generalConfig);
    expect(useTimersStore.getState().displayConfig).toBe(displayConfig);
    expect(useTimersStore.getState().hiddenTimers).toBe(hiddenTimers);
  });

  it("seeds notification and detector defaults once per account and releases queued detections", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });

    const flushPending = vi
      .spyOn(npcsDetectionProcessor, "flushPending")
      .mockImplementation(() => {});

    seedSettingsDocuments(harness.queryClient, createSettingsDocuments());

    const view = renderHook(() => useSettingsHydration(), {
      wrapper: harness.wrapper,
    });

    await act(() => vi.runOnlyPendingTimersAsync());
    expect(patchBodies).toHaveLength(1);
    view.rerender();
    await act(() => vi.runOnlyPendingTimersAsync());

    const operations = JSON.parse(patchBodies[0] ?? "{}").operations;

    expect(operations).toEqual([
      expect.objectContaining({
        domain: "notifications",
        scope: { type: "GAME_ACCOUNT", id: "202" },
        set: {
          presentation: expect.objectContaining({
            guildIds: ["guild-1", "guild-2", "guild-3"],
          }),
        },
      }),
      expect.objectContaining({
        domain: "gameData",
        scope: { type: "GAME_ACCOUNT", id: "202" },
        set: { detector: expect.objectContaining({ routingRules: [] }) },
      }),
    ]);
    expect(patchBodies).toHaveLength(1);
    expect(flushPending).toHaveBeenCalledWith("202");
    flushPending.mockRestore();
  });
  it("sends a write still in the debounce window when the page unloads", async () => {
    seedSettingsDocuments(
      harness.queryClient,
      createSettingsDocuments({
        "notifications.presentation": {},
        "gameData.detector": {},
      }),
    );
    renderHook(() => useSettingsHydration(), { wrapper: harness.wrapper });

    expect(
      enqueueSettingsPatch({
        domain: "general",
        set: { allowWorldSelection: true },
      }),
    ).toBe(true);

    window.dispatchEvent(new PageTransitionEvent("pagehide"));

    await waitFor(() => expect(patchBodies).toHaveLength(1));
    expect(patchKeepalive).toEqual([true]);
    expect(JSON.parse(patchBodies[0] ?? "{}").operations).toEqual([
      expect.objectContaining({
        domain: "general",
        set: { allowWorldSelection: true },
      }),
    ]);
  });
});
