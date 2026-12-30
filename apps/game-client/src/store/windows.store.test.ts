import type { JsonValue } from "@lootlog/schema/http-scalars";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { storageKey } from "@/lib/storage-key";
import { useWindowsStore } from "./windows.store";

const windowsKey = storageKey("ll-windows-state");

const readSavedWindows = (): typeof JsonValue.Type =>
  JSON.parse(localStorage.getItem(windowsKey) ?? "null");

async function restoreWindows(
  version: number,
  state: Record<string, typeof JsonValue.Type>,
) {
  localStorage.setItem(windowsKey, JSON.stringify({ version, state }));
  await useWindowsStore.persist.rehydrate();

  return useWindowsStore.getState();
}

describe("windows store", () => {
  beforeEach(() => {
    useWindowsStore.setState(useWindowsStore.getInitialState(), true);
    localStorage.clear();
  });

  it("hydrates partial saved windows without losing defaults or extension fields", async () => {
    const initial = useWindowsStore.getInitialState();

    const state = await restoreWindows(14, {
      "party-finder": {
        size: { width: 420 },
        position: { x: 35, y: 50 },
        opacity: 2,
        addonFlag: "keep",
      },
      settings: {
        open: true,
        size: { width: 900, height: "invalid" },
        state: {
          activeTab: "diagnostics",
          activeSubsection: "debug",
          addonOption: 17,
        },
      },
      chat: {
        open: false,
        position: { x: -12, y: 70 },
        opacity: 5,
        locked: true,
      },
      addonPreferences: { enabled: true },
      setOpen: "stored action",
      toggleOpen: null,
    });

    expect(state["party-finder"]).toMatchObject({
      open: initial["party-finder"].open,
      position: { x: 35, y: 50 },
      size: { width: 420, height: initial["party-finder"].size.height },
      opacity: 2,
      addonFlag: "keep",
    });
    expect(state.settings).toMatchObject({
      open: true,
      size: { width: 900, height: initial.settings.size.height },
      state: {
        activeTab: "diagnostics",
        activeSubsection: "debug",
        addonOption: 17,
      },
    });
    expect(state.chat).toMatchObject({
      open: false,
      position: { x: -12, y: 70 },
      opacity: 5,
      locked: true,
    });
    expect(state).toHaveProperty("addonPreferences", { enabled: true });
    expect(state.setOpen).toBe(initial.setOpen);
    expect(state.toggleOpen).toBe(initial.toggleOpen);
    state.setOpen("chat", true);
    expect(useWindowsStore.getState().chat.open).toBe(true);

    const saved = readSavedWindows();

    expect(saved).toHaveProperty("state.addonPreferences", { enabled: true });
    expect(saved).toHaveProperty("state.party-finder.addonFlag", "keep");
    expect(saved).not.toHaveProperty("state.setOpen");
  });

  it("repairs each invalid saved window field from defaults and keeps valid neighbours", async () => {
    const initial = useWindowsStore.getInitialState();

    const state = await restoreWindows(19, {
      chat: "corrupt",
      timers: [{ open: true }],
      notifications: {
        open: "yes",
        locked: true,
        opacity: 7,
        maxContentHeight: 250,
        position: { x: "left", y: 20, addonAnchor: "top" },
        size: [300, 200],
        addonFlag: "keep",
      },
      "npc-detector": { opacity: 3, position: null, size: { width: 280 } },
      settings: {
        open: true,
        state: { activeTab: "retired", activeSubsection: 5, addon: 1 },
      },
    });

    expect(state.chat).toStrictEqual(initial.chat);
    expect(state.timers).toStrictEqual(initial.timers);
    expect(state.notifications).toStrictEqual({
      ...initial.notifications,
      locked: true,
      collapsed: undefined,
      maxContentHeight: 250,
      position: {
        x: initial.notifications.position.x,
        y: 20,
        addonAnchor: "top",
      },
      addonFlag: "keep",
    });
    expect(state["npc-detector"]).toStrictEqual({
      ...initial["npc-detector"],
      collapsed: undefined,
      maxContentHeight: undefined,
      opacity: 3,
      size: { ...initial["npc-detector"].size, width: 280 },
    });
    expect(state.settings.open).toBe(true);
    expect(state.settings.state).toStrictEqual({
      activeTab: undefined,
      activeSubsection: undefined,
      addon: 1,
    });
  });

  it("keeps the unhydrated defaults when a saved window payload is not an object", async () => {
    const initial = useWindowsStore.getInitialState();

    const state = await restoreWindows(19, {
      chat: { open: false, locked: true },
      settings: { open: true, state: ["diagnostics"] },
    });

    expect(state.chat).toStrictEqual(initial.chat);
    expect(state.settings).toStrictEqual(initial.settings);
  });

  it("does not notify subscribers when reapplying the focused window's state", () => {
    const store = useWindowsStore.getState();
    store.setOpen("notifications", true);
    store.setPosition("notifications", { x: 10, y: 20 });
    const before = useWindowsStore.getState();
    const current = before.notifications;
    const listener = vi.fn<Parameters<typeof useWindowsStore.subscribe>[0]>();
    const unsubscribe = useWindowsStore.subscribe(listener);

    store.setOpen("notifications", true);
    store.setCurrentWindowFocus("notifications");
    store.setSize("notifications", { ...current.size });
    store.setPosition("notifications", { ...current.position });
    store.setOpacity("notifications", current.opacity);
    store.setLocked("notifications", current.locked);
    unsubscribe();

    expect(useWindowsStore.getState()).toBe(before);
    expect(listener).not.toHaveBeenCalled();
  });

  it("focuses only player-opened windows and keeps focus out of saved state", () => {
    const button = document.createElement("button");
    document.body.append(button);
    button.focus();

    useWindowsStore.getState().setOpen("npc-detector", true);
    expect(useWindowsStore.getState().focusRequest).toBeUndefined();

    useWindowsStore.getState().toggleOpen("online-players");
    expect(useWindowsStore.getState().focusRequest).toEqual({
      windowId: "online-players",
      returnFocusTo: button,
    });

    expect(useWindowsStore.getState().windowFocusHistory[0]).toBe(
      "online-players",
    );
    const saved = readSavedWindows();
    expect(saved).toHaveProperty("state.online-players.open", true);
    expect(saved).not.toHaveProperty("state.windowFocusHistory");
    expect(saved).not.toHaveProperty("state.focusRequest");

    useWindowsStore.getState().toggleOpen("online-players");
    expect(useWindowsStore.getState().focusRequest).toBeUndefined();

    useWindowsStore.getState().openAndFocus("settings");
    useWindowsStore.getState().setOpen("settings", false);
    expect(useWindowsStore.getState().focusRequest).toBeUndefined();
    button.remove();
  });

  it("preserves the active settings tab while closing and reopening", () => {
    useWindowsStore.setState((state) => ({
      settings: {
        ...state.settings,
        open: true,
        state: { activeTab: "notifications" },
      },
    }));

    useWindowsStore.getState().setOpen("settings", false);

    expect(useWindowsStore.getState().settings.state.activeTab).toBe(
      "notifications",
    );

    useWindowsStore.getState().setOpen("settings", true);

    expect(useWindowsStore.getState().settings.state.activeTab).toBe(
      "notifications",
    );
  });

  it("resets window geometry while keeping open state and the settings page", () => {
    useWindowsStore.setState((state) => ({
      settings: {
        ...state.settings,
        open: true,
        position: { x: 300, y: 200 },
        hasDefinedPosition: true,
        size: { width: 500, height: 400 },
        state: { activeTab: "sounds", activeSubsection: "sounds" },
      },
      timers: {
        ...state.timers,
        open: false,
        position: { x: 40, y: 40 },
        hasDefinedPosition: true,
        opacity: 2,
        locked: true,
        maxContentHeight: 300,
      },
    }));
    useWindowsStore.getState().setCollapsed("quick-access", true);

    useWindowsStore.getState().resetWindowLayout();

    const { settings, timers } = useWindowsStore.getState();
    const defaults = useWindowsStore.getInitialState();

    expect(settings).toMatchObject({
      open: true,
      position: defaults.settings.position,
      hasDefinedPosition: false,
      size: defaults.settings.size,
      state: { activeTab: "sounds", activeSubsection: "sounds" },
    });
    expect(timers).toMatchObject({
      open: false,
      position: defaults.timers.position,
      hasDefinedPosition: false,
      opacity: defaults.timers.opacity,
      locked: false,
    });
    expect(timers.maxContentHeight).toBeUndefined();
    expect(useWindowsStore.getState()["quick-access"].collapsed).toBeFalsy();
  });

  it.each([
    [12, "event-mode"],
    [14, "timer-settings-conflict"],
    [18, "add-timer"],
    [19, "create-notification"],
    [21, "global-chat"],
  ] as const)(
    "upgrades v%i without carrying %s into the next save",
    async (version, retired) => {
      const state = await restoreWindows(version, {
        [retired]: { open: true },
        command: { open: true },
        chat: { open: true, position: { x: 10, y: 20 } },
        timers: { position: { x: 120, y: 80 }, hasDefinedPosition: true },
      });

      expect(state).not.toHaveProperty(retired);
      expect(state.command.open).toBe(false);
      expect(state.chat).toMatchObject({
        open: true,
        position: { x: 10, y: 20 },
      });
      const saved = readSavedWindows();
      expect(saved).not.toHaveProperty(`state.${retired}`);
      expect(saved).toMatchObject({
        state: {
          chat: { position: { x: 10, y: 20 } },
          timers: { position: { x: 120, y: 80 }, hasDefinedPosition: true },
        },
      });
    },
  );

  it.each([
    [11, "npc-detector", undefined, "detector", "detector"],
    [11, "appearance", undefined, "chat", "chat-appearance"],
    [13, "appearance", "chat", "chat", "chat-appearance"],
    [13, "appearance", "npc-colors", "appearance", "npc-colors"],
    [15, "notifications", "notification-mutes", "mutes", "muted-players"],
    [16, "notifications", "routing", "detector", "detector"],
    [17, "appearance", "interface", "general", "behavior"],
    [17, "general", "catching", "catching", "catching"],
  ] as const)(
    "restores v%i settings from %s / %s to %s / %s",
    async (version, activeTab, activeSubsection, domain, subsection) => {
      const { settings } = await restoreWindows(version, {
        settings: {
          position: { x: 18, y: 24 },
          size: { width: 640, height: 470 },
          state:
            activeSubsection === undefined
              ? { activeTab }
              : { activeTab, activeSubsection },
        },
      });

      expect(settings).toMatchObject({
        position: { x: 18, y: 24 },
        size: { width: 640, height: 470 },
        state: { activeTab: domain, activeSubsection: subsection },
      });
    },
  );

  it.each([
    [{ x: 0, y: 0 }, false],
    [{ x: 24, y: 48 }, true],
  ] as const)(
    "recognizes a player-defined settings position at %j as %s",
    async (position, defined) => {
      const { settings } = await restoreWindows(3, { settings: { position } });

      expect(settings).toMatchObject({
        position,
        hasDefinedPosition: defined,
        state: { activeTab: "general", activeSubsection: "behavior" },
      });
    },
  );

  it("resets only the legacy automatic quick access width", async () => {
    const state = await restoreWindows(10, {
      "quick-access": {
        open: true,
        position: { x: 30, y: 40 },
        hasDefinedPosition: true,
        size: { width: 412, height: 88 },
        opacity: 2,
        locked: true,
      },
    });

    expect(state["quick-access"]).toMatchObject({
      open: true,
      position: { x: 30, y: 40 },
      hasDefinedPosition: true,
      size: { width: 250, height: 88 },
      opacity: 2,
      locked: true,
    });
  });

  it("drops legacy focus while preserving window layout and height limits", async () => {
    const state = await restoreWindows(9, {
      notifications: { position: { x: 30, y: 40 }, maxContentHeight: 160 },
      "npc-detector": { maxContentHeight: 220 },
      currentWindowFocus: "notifications",
      windowFocusHistory: ["notifications", "chat"],
    });

    expect(state.notifications).toMatchObject({
      position: { x: 30, y: 40 },
      maxContentHeight: 160,
    });
    expect(state["npc-detector"].maxContentHeight).toBe(220);
    expect(state).not.toHaveProperty("currentWindowFocus");
    expect(state.windowFocusHistory).toEqual([]);
  });

  it("keeps the online players layout when clearing old view filters", async () => {
    const state = await restoreWindows(7, {
      "online-players": {
        open: true,
        position: { x: 50, y: 60 },
        hasDefinedPosition: true,
        size: { width: 280, height: 340 },
        opacity: 2,
        locked: true,
        state: {
          viewMode: "members",
          filtersVisible: false,
          filtersByGuildId: { "guild-1": { minLvl: 100, maxLvl: 200 } },
        },
      },
    });

    expect(state["online-players"]).not.toHaveProperty("state");
    expect(state["online-players"]).toMatchObject({
      open: true,
      position: { x: 50, y: 60 },
      hasDefinedPosition: true,
      size: { width: 280, height: 340 },
      opacity: 2,
      locked: true,
    });
  });
});
