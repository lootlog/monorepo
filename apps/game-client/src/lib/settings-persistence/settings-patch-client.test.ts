import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, onTestFinished } from "vitest";
import { getGetUserPreferencesUrl } from "@lootlog/client/main";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import {
  createSettingsDocuments,
  seedSettingsDocuments,
} from "@/test/settings-documents-fixtures";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { startGameClientBootstrap } from "@/lib/game-client-bootstrap";
import { useGlobalStore } from "@/store/global.store";
import {
  enqueueSettingsPatch,
  getCurrentSettingsDocumentsQueryKey,
  readCurrentSettingsDocuments,
  settingsPatchQueue,
} from "./settings-patch-client";
import {
  getGuildTimersDocumentsQueryKey,
  selectSettingsValue,
  type SettingsDocuments,
} from "./settings-documents";
import {
  reportSettingsSave,
  useSettingsSaveStatusStore,
} from "./settings-save-status.store";
import {
  useGuildTimersDocuments,
  useSettingsDocuments,
} from "./use-settings-documents";

const updatedAt = "2026-12-31T12:00:00.000Z";

const user = { type: "USER", id: "user" } as const;

const editWorldSelection = (allowWorldSelection: boolean) =>
  enqueueSettingsPatch({ domain: "general", set: { allowWorldSelection } });

const conflict = () => Response.json({}, { status: 409 });

describe("saving preferences from the game", () => {
  beforeEach(() => {
    setTestRuntimeGame();
    useGlobalStore.setState({ gameState: { gameInitialized: true } });
  });

  it("coalesces repeated clicks across the initial user lookup into one valid operation", async () => {
    const { request, queryClient, preferencesKey, setPreferences } =
      createGuildPreferencesTest();

    queryClient.removeQueries({ queryKey: preferencesKey });
    request.mockResolvedValueOnce(Response.json(createSettingsDocuments()));
    editWorldSelection(true);
    setPreferences();
    editWorldSelection(false);
    await settingsPatchQueue.flush();
    expect(
      JSON.parse(String(request.mock.calls[0]?.[1]?.body)).operations,
    ).toEqual([
      {
        domain: "general",
        scope: user,
        set: { allowWorldSelection: false },
        unset: [],
      },
    ]);
  });

  it("does not erase saved pins when a local click precedes the first timer projection", async () => {
    const { request, queryClient } = createGuildPreferencesTest();
    seedSettingsDocuments(
      queryClient,
      createSettingsDocuments({ "timers.pinnedTimers": ["first"] }),
    );
    request.mockResolvedValueOnce(Response.json(createSettingsDocuments()));
    enqueueSettingsPatch({
      domain: "timers",
      set: { pinnedTimers: ["second"] },
      previousLists: { pinnedTimers: [] },
    });
    expect(
      selectSettingsValue(
        readCurrentSettingsDocuments(),
        "timers.pinnedTimers",
      ),
    ).toEqual(["first", "second"]);
    await settingsPatchQueue.flush();
    expect(JSON.parse(String(request.mock.calls[0]?.[1]?.body))).toMatchObject({
      operations: [{ set: { pinnedTimers: ["first", "second"] } }],
    });
  });

  it("finishes loading another organization when a pin is saved during a membership refresh", async () => {
    const { request, queryClient, wrapper } = createGuildPreferencesTest();
    const initial = createSettingsDocuments();
    const saved = createSettingsDocuments({ "timers.pinnedTimers": ["npc"] });
    const old = Promise.withResolvers<Response>();
    queryClient.setQueryData(getGuildTimersDocumentsQueryKey(["a"]), {
      guilds: { a: initial },
    });
    request
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce(Response.json(saved))
      .mockResolvedValueOnce(
        Response.json({ guilds: { a: saved, b: initial } }),
      );

    const { result } = renderHook(() => useGuildTimersDocuments(["a", "b"]), {
      wrapper,
    });

    await waitFor(() => expect(request).toHaveBeenCalledOnce());
    await act(async () => {
      enqueueSettingsPatch({
        domain: "timers",
        scopeType: "GUILD",
        guildId: "a",
        set: { pinnedTimers: ["npc"] },
      });
      await settingsPatchQueue.flush();
      old.resolve(Response.json({ guilds: { a: initial, b: initial } }));
    });
    await waitFor(() => expect(result.current.data?.guilds.b).toBeDefined());
    expect(
      selectSettingsValue(result.current.data?.guilds.a, "timers.pinnedTimers"),
    ).toEqual(["npc"]);
  });

  it("preserves a newer NPC assignment when a second browser deletes its former color", async () => {
    const { request, queryClient } = createGuildPreferencesTest();
    seedSettingsDocuments(
      queryClient,
      createSettingsDocuments({
        "appearance.timers.timersColors": { "Dr. X": "red", Hero: "red" },
      }),
    );

    const latest = createSettingsDocuments({
      "appearance.timers.timersColors": { "Dr. X": "blue", Hero: "red" },
    });

    request
      .mockResolvedValueOnce(conflict())
      .mockResolvedValueOnce(Response.json(latest))
      .mockResolvedValueOnce(Response.json(latest));
    enqueueSettingsPatch({
      domain: "appearance",
      unset: [
        "timers.customColors.red",
        "timers.timersColors.Dr. X",
        "timers.timersColors.Hero",
      ],
    });
    await settingsPatchQueue.flush();
    expect(
      JSON.parse(String(request.mock.calls[2]?.[1]?.body ?? "{}")),
    ).toMatchObject({
      operations: [
        { unset: ["timers.customColors.red", "timers.timersColors.Hero"] },
      ],
    });
  });

  it("uses the signed-in user for a change made before the first preferences read", async () => {
    const { request, queryClient, preferencesKey } =
      createGuildPreferencesTest();

    const preferences = queryClient.getQueryData(preferencesKey);
    queryClient.removeQueries({ queryKey: preferencesKey });
    request.mockImplementation(async (input) =>
      new URL(String(input)).pathname === getGetUserPreferencesUrl()
        ? Response.json(preferences)
        : Response.json(
            createSettingsDocuments({ "general.allowWorldSelection": true }),
          ),
    );
    editWorldSelection(true);
    await settingsPatchQueue.flush();
    expect(
      JSON.parse(String(request.mock.calls.at(-1)?.[1]?.body ?? "{}")),
    ).toMatchObject({
      operations: [{ scope: user, set: { allowWorldSelection: true } }],
      context: { gameAccountId: "202", characterId: "101" },
    });
  });

  it("keeps a confirmed edit when a previous server read finishes late", async () => {
    const { request, wrapper, queryClient } = createGuildPreferencesTest();
    const old = Promise.withResolvers<Response>();
    request
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce(
        Response.json(
          createSettingsDocuments({ "general.allowWorldSelection": true }),
        ),
      );
    const { result } = renderHook(() => useSettingsDocuments(), { wrapper });

    const read = queryClient.invalidateQueries({
      queryKey: getCurrentSettingsDocumentsQueryKey(),
    });

    await waitFor(() => expect(request).toHaveBeenCalledOnce());
    await act(async () => {
      editWorldSelection(true);
      await settingsPatchQueue.flush();
      old.resolve(
        Response.json(
          createSettingsDocuments({ "general.allowWorldSelection": false }),
        ),
      );
      await read;
    });
    await waitFor(() => expect(result.current.isFetching).toBe(false));
    expect(
      selectSettingsValue(
        readCurrentSettingsDocuments(),
        "general.allowWorldSelection",
      ),
    ).toBe(true);
  });

  it("does not restore the startup snapshot after an early character save", async () => {
    const { request, queryClient, wrapper } = createGuildPreferencesTest();
    const key = getCurrentSettingsDocumentsQueryKey();
    queryClient.removeQueries({ queryKey: key });
    const bootstrap = Promise.withResolvers<Response>();
    const battlePanel = { isBattleCollectionEnabled: true };

    const documents = createSettingsDocuments(
      { "gameData.battlePanel": battlePanel },
      { type: "CHARACTER", id: "202:101" },
    );

    request
      .mockReturnValueOnce(bootstrap.promise)
      .mockResolvedValueOnce(Response.json(documents))
      .mockResolvedValueOnce(Response.json(documents));
    const stop = startGameClientBootstrap(queryClient);
    onTestFinished(stop);
    const { result } = renderHook(() => useSettingsDocuments(), { wrapper });
    await waitFor(() => expect(request).toHaveBeenCalledOnce());
    enqueueSettingsPatch({
      domain: "gameData",
      scopeType: "CHARACTER",
      set: { battlePanel },
    });
    const saving = settingsPatchQueue.flush();
    await waitFor(() =>
      expect(
        queryClient.getQueryState(key)?.isInvalidated ||
          queryClient.getQueryState(key)?.data,
      ).toBeTruthy(),
    );
    await act(async () => {
      bootstrap.resolve(
        Response.json({
          accessibleGuilds: null,
          guildPermissions: null,
          userPreferences: null,
          lootlogConfig: null,
          guildTimerDocuments: null,
          organizationAnnouncements: null,
          characterAura: null,
          characterAuras: null,
          settingsDocuments: createSettingsDocuments({
            "gameData.battlePanel": { isBattleCollectionEnabled: false },
          }),
        }),
      );
      await saving;
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(
      selectSettingsValue(result.current.data, "gameData.battlePanel"),
    ).toEqual(battlePanel);
  });

  it("overlays unsent edits on the first documents response", async () => {
    const { request, wrapper, queryClient } = createGuildPreferencesTest();
    queryClient.removeQueries({
      queryKey: getCurrentSettingsDocumentsQueryKey(),
    });
    const old = Promise.withResolvers<Response>();
    request.mockReturnValueOnce(old.promise);
    const { result } = renderHook(() => useSettingsDocuments(), { wrapper });
    await waitFor(() => expect(request).toHaveBeenCalledOnce());
    editWorldSelection(true);
    old.resolve(Response.json(createSettingsDocuments()));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(
      selectSettingsValue(result.current.data, "general.allowWorldSelection"),
    ).toBe(true);
  });

  it("keeps a failed save available after an unrelated request succeeds", async () => {
    const { request } = createGuildPreferencesTest();
    request
      .mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockResolvedValueOnce(
        Response.json(
          createSettingsDocuments({ "general.allowWorldSelection": true }),
        ),
      );
    editWorldSelection(true);
    await settingsPatchQueue.flush();
    reportSettingsSave.saving(["catching.101"]);
    reportSettingsSave.saved();
    const status = useSettingsSaveStatusStore.getState();
    expect(status.status).toBe("error");
    expect(status.keyMarks["catching.101"]?.status).toBe("saved");
    status.retry?.();
    await settingsPatchQueue.flush();
    expect(request).toHaveBeenCalledTimes(2);
    expect(useSettingsSaveStatusStore.getState().status).toBe("saved");
  });

  it("keeps a second edit alive when the page closes during the first save", async () => {
    const { request } = createGuildPreferencesTest();
    const first = Promise.withResolvers<Response>();
    request
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce(Response.json(createSettingsDocuments()));
    editWorldSelection(true);
    const saving = settingsPatchQueue.flush();
    editWorldSelection(false);
    const closing = settingsPatchQueue.flush({ keepalive: true });
    first.resolve(Response.json(createSettingsDocuments()));
    await Promise.all([saving, closing]);
    expect(request.mock.calls[1]?.[1]?.keepalive).toBe(true);
  });

  it("shows a failed second change to the same switch until retry succeeds", async () => {
    const { request } = createGuildPreferencesTest();
    const first = Promise.withResolvers<Response>();
    request
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockResolvedValueOnce(
        Response.json(
          createSettingsDocuments({ "general.allowWorldSelection": false }),
        ),
      );
    editWorldSelection(true);
    const saving = settingsPatchQueue.flush();
    editWorldSelection(false);
    first.resolve(
      Response.json(
        createSettingsDocuments({ "general.allowWorldSelection": true }),
      ),
    );
    await saving;

    const mark = () =>
      useSettingsSaveStatusStore.getState().keyMarks[
        "general.allowWorldSelection"
      ]?.status;

    expect(mark()).toBe("error");
    await settingsPatchQueue.retry();
    expect(mark()).toBe("saved");
    expect(
      selectSettingsValue(
        readCurrentSettingsDocuments(),
        "general.allowWorldSelection",
      ),
    ).toBe(false);
  });

  it("rebases edits to one organization's pinned timers on its own layer after another browser saves", async () => {
    const { request, queryClient } = createGuildPreferencesTest();
    const guild = { type: "GUILD", id: "guild-1" } as const;
    const key = getGuildTimersDocumentsQueryKey([guild.id]);

    const documents = (ids: string[], version: string): SettingsDocuments => {
      const { timers } = createSettingsDocuments(
        { "timers.pinnedTimers": ids },
        guild,
      ).domains;

      if (!timers) throw new Error("Missing timers");

      return {
        domains: {
          timers: {
            ...timers,
            layers: [
              {
                scope: user,
                overrides: { pinnedTimers: ["other"] },
                updatedAt: "2026-12-31T14:00:00.000Z",
              },
              {
                scope: guild,
                overrides: { pinnedTimers: ids },
                updatedAt: version,
              },
            ],
          },
        },
      };
    };

    const nextVersion = "2026-12-31T13:00:00.000Z";
    queryClient.setQueryData(key, {
      guilds: { [guild.id]: documents(["remove", "keep"], updatedAt) },
    });
    const latest = documents(["remove", "other-browser"], nextVersion);
    request
      .mockResolvedValueOnce(conflict())
      .mockResolvedValueOnce(Response.json(latest))
      .mockResolvedValueOnce(
        Response.json(
          documents(["other-browser", "new"], "2026-12-31T15:00:00.000Z"),
        ),
      );

    const pin = (ids: string[]) =>
      enqueueSettingsPatch({
        domain: "timers",
        scopeType: "GUILD",
        guildId: guild.id,
        set: { pinnedTimers: ids },
      });

    pin(["keep"]);
    pin(["keep", "new"]);
    await settingsPatchQueue.flush();
    expect(JSON.parse(String(request.mock.calls[0]?.[1]?.body))).toMatchObject({
      operations: [{ expectedUpdatedAt: updatedAt }],
    });
    expect(
      new URL(String(request.mock.calls[1]?.[0])).searchParams.get("guildId"),
    ).toBe(guild.id);
    expect(JSON.parse(String(request.mock.calls[2]?.[1]?.body))).toEqual({
      operations: [
        {
          domain: "timers",
          scope: guild,
          set: { pinnedTimers: ["other-browser", "new"] },
          unset: [],
          expectedUpdatedAt: nextVersion,
        },
      ],
      context: { guildId: guild.id },
    });
  });

  it("does not import legacy preferences over a newer explicit choice", async () => {
    const { request, queryClient } = createGuildPreferencesTest();
    seedSettingsDocuments(queryClient, createSettingsDocuments());
    request
      .mockResolvedValueOnce(conflict())
      .mockResolvedValueOnce(
        Response.json(
          createSettingsDocuments({ "general.allowWorldSelection": false }),
        ),
      );
    enqueueSettingsPatch({
      domain: "general",
      set: { allowWorldSelection: true },
      onlyIfDefault: true,
    });
    await settingsPatchQueue.flush();
    expect(request).toHaveBeenCalledTimes(2);
    expect(
      selectSettingsValue(
        readCurrentSettingsDocuments(),
        "general.allowWorldSelection",
      ),
    ).toBe(false);
    expect(useSettingsSaveStatusStore.getState().status).toBe("saved");
  });
});
