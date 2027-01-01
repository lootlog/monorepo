import { createUserPreferences } from "@/test/user-preferences-fixtures";
import { configureApiClients } from "@lootlog/client/transport";
import { focusManager, QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createQueryClientWrapper } from "@/test/query-client-wrapper";
import { useSettingsSaveStatusStore } from "@/lib/settings-persistence/settings-save-status.store";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import * as UsersModule from "@lootlog/client/main";
import type {
  UpdateUserPreferencesDto,
  UserPreferencesResponseDto,
} from "@lootlog/client/main";

import {
  useUpdateUserPreferences,
  useUserPreferences,
} from "./use-user-preferences";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

const respond =
  vi.fn<(request: Request) => Promise<UserPreferencesResponseDto>>();

const createStoredPreferences = () =>
  createUserPreferences({
    userId: "user-1",
    guildsOrder: ["guild-1"],
    mutes: {
      players: [{ discordId: "discord-1", displayName: "Alpha" }],
      npcs: [
        {
          npcKey: "npc-1",
          npcId: 1,
          name: "Orla",
          npcType: "HERO",
          lvl: 120,
          prof: "w",
          icon: "orla.png",
        },
      ],
    },
  });

describe("useUpdateUserPreferences", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        mutations: {
          retry: false,
        },
        queries: {
          retry: false,
        },
      },
    });

    respond.mockReset();

    const restore = configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: async (input, init) =>
          Response.json(await respond(new Request(input, init))),
      },
    });

    onTestFinished(() => {
      restore();
      queryClient.clear();
    });
  });

  it("optimistically merges a partial chat appearance patch", async () => {
    const deferred = Promise.withResolvers<UserPreferencesResponseDto>();
    const previousData = createStoredPreferences();

    const payload: UpdateUserPreferencesDto = {
      chatAppearance: { messageGapPx: 12 },
    };

    respond.mockReturnValue(deferred.promise);
    queryClient.setQueryData(
      UsersModule.getGetUserPreferencesQueryKey(),
      previousData,
    );

    const { result } = renderHook(() => useUpdateUserPreferences(), {
      wrapper: createQueryClientWrapper(queryClient),
    });

    act(() => result.current.mutate(payload));

    await waitFor(() => {
      const optimistic = queryClient.getQueryData<UserPreferencesResponseDto>(
        UsersModule.getGetUserPreferencesQueryKey(),
      );

      expect(optimistic?.chatAppearance).toEqual({
        ...previousData.chatAppearance,
        messageGapPx: 12,
      });
    });

    deferred.resolve({
      ...previousData,
      chatAppearance: {
        ...previousData.chatAppearance,
        messageGapPx: 12,
      },
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it("keeps saved preferences on focus until they are explicitly invalidated", async () => {
    const preferences = createStoredPreferences();
    const queryKey = UsersModule.getGetUserPreferencesQueryKey();
    queryClient.setQueryData(queryKey, preferences, {
      updatedAt: fixedNow.getTime() - 120_000,
    });
    respond.mockResolvedValue({ ...preferences, hiddenGuildIds: ["guild-1"] });

    const { result } = renderHook(() => useUserPreferences(), {
      wrapper: createQueryClientWrapper(queryClient),
    });

    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(respond).not.toHaveBeenCalled();
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey });
    });
    await waitFor(() =>
      expect(result.current.data?.hiddenGuildIds).toEqual(["guild-1"]),
    );
    expect(respond).toHaveBeenCalledTimes(1);
    focusManager.setFocused(undefined);
  });

  it.each([
    { first: "saved", second: "saved", hidden: ["guild-1", "guild-2"] },
    { first: "failed", second: "failed", hidden: [] },
    { first: "saved", second: "failed", hidden: ["guild-1"] },
    { first: "failed", second: "saved", hidden: ["guild-1", "guild-2"] },
  ])(
    "keeps queued visibility changes until both saves settle and restores the last confirmed preferences ($first then $second)",
    async ({ first, second, hidden }) => {
      const firstDeferred = Promise.withResolvers<UserPreferencesResponseDto>();

      const secondDeferred =
        Promise.withResolvers<UserPreferencesResponseDto>();

      const previousData = createStoredPreferences();
      const queryKey = UsersModule.getGetUserPreferencesQueryKey();

      const readHiddenGuildIds = () =>
        queryClient.getQueryData<UserPreferencesResponseDto>(queryKey)
          ?.hiddenGuildIds;

      respond
        .mockReturnValueOnce(firstDeferred.promise)
        .mockReturnValueOnce(secondDeferred.promise);
      queryClient.setQueryData(queryKey, previousData);

      const wrapper = createQueryClientWrapper(queryClient);
      const switcher = renderHook(useUpdateUserPreferences, { wrapper });
      const settings = renderHook(useUpdateUserPreferences, { wrapper });

      act(() => {
        switcher.result.current.mutateFromCurrent((current) => ({
          hiddenGuildIds: [...(current?.hiddenGuildIds ?? []), "guild-1"],
        }));
        settings.result.current.mutateFromCurrent((current) => ({
          hiddenGuildIds: [...(current?.hiddenGuildIds ?? []), "guild-2"],
        }));
      });

      expect(readHiddenGuildIds()).toEqual(["guild-1", "guild-2"]);
      expect(queryClient.getQueryData(queryKey)).not.toHaveProperty(
        "previousHiddenGuildIds",
      );
      await waitFor(() => expect(respond).toHaveBeenCalledTimes(1));
      expect(await respond.mock.calls[0]![0].json()).toEqual({
        hiddenGuildIds: ["guild-1"],
        previousHiddenGuildIds: [],
      });

      const firstResponse = {
        ...previousData,
        hiddenGuildIds: ["guild-1"],
        theme: "updated",
      };

      if (first === "saved") firstDeferred.resolve(firstResponse);
      else firstDeferred.reject(new Error("First save failed"));
      await waitFor(() => expect(respond).toHaveBeenCalledTimes(2));
      expect(readHiddenGuildIds()).toEqual(["guild-1", "guild-2"]);

      const secondRequest = {
        hiddenGuildIds: ["guild-1", "guild-2"],
        previousHiddenGuildIds: first === "saved" ? ["guild-1"] : [],
      };

      expect(await respond.mock.calls[1]![0].json()).toEqual(secondRequest);

      if (second === "saved") {
        secondDeferred.resolve({
          ...firstResponse,
          hiddenGuildIds: ["guild-1", "guild-2"],
        });
      } else {
        secondDeferred.reject(new Error("Second save failed"));
      }

      await waitFor(() =>
        expect(settings.result.current.status).toBe(
          second === "saved" ? "success" : "error",
        ),
      );
      expect(queryClient.getQueryData(queryKey)).toEqual({
        ...previousData,
        theme: first === "saved" || second === "saved" ? "updated" : "default",
        hiddenGuildIds: hidden,
      });
      expect(useSettingsSaveStatusStore.getState().status).toBe(
        second === "saved" ? "saved" : "error",
      );
      expect(respond).toHaveBeenCalledTimes(2);
    },
  );

  it.each([
    { next: ["guild-1", "guild-2"], previous: [] },
    { next: [], previous: ["guild-1"] },
  ])(
    "retries overlapping visibility changes to $next and keeps the other browser's choice",
    async ({ next, previous }) => {
      const queryKey = UsersModule.getGetUserPreferencesQueryKey();

      const saved = {
        ...createStoredPreferences(),
        hiddenGuildIds: [...next, "other-browser"],
      };

      queryClient.setQueryData(queryKey, createStoredPreferences());
      respond
        .mockRejectedValueOnce(new Error("Lost first response"))
        .mockRejectedValueOnce(new Error("Lost second response"))
        .mockResolvedValueOnce(saved);

      const { result } = renderHook(useUpdateUserPreferences, {
        wrapper: createQueryClientWrapper(queryClient),
      });

      act(() => {
        result.current.mutateFromCurrent(() => ({
          hiddenGuildIds: ["guild-1"],
        }));
        result.current.mutateFromCurrent(() => ({ hiddenGuildIds: next }));
      });
      await waitFor(() => expect(result.current.isError).toBe(true));
      act(() => useSettingsSaveStatusStore.getState().retry?.());
      await waitFor(() =>
        expect(queryClient.getQueryData(queryKey)).toEqual(saved),
      );
      expect(await respond.mock.calls[2]![0].json()).toEqual({
        hiddenGuildIds: next,
        previousHiddenGuildIds: previous,
      });
    },
  );

  it("retries a rejected visibility change without replaying a successful reorder", async () => {
    const previous = createStoredPreferences();
    const reordered = { ...previous, guildsOrder: ["guild-2", "guild-1"] };
    const queryKey = UsersModule.getGetUserPreferencesQueryKey();
    queryClient.setQueryData(queryKey, previous);
    const visibility = { hiddenGuildIds: ["guild-1"] };
    respond
      .mockRejectedValueOnce(new Error("Visibility save failed"))
      .mockResolvedValueOnce(reordered)
      .mockResolvedValueOnce({ ...reordered, ...visibility });

    const { result } = renderHook(useUpdateUserPreferences, {
      wrapper: createQueryClientWrapper(queryClient),
    });

    act(() => {
      result.current.mutate(visibility);
      result.current.mutate({ guildsOrder: reordered.guildsOrder });
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData(queryKey)).toEqual(reordered);
    expect(useSettingsSaveStatusStore.getState().status).toBe("error");
    act(() => useSettingsSaveStatusStore.getState().retry?.());
    await waitFor(() =>
      expect(useSettingsSaveStatusStore.getState().status).toBe("saved"),
    );
    expect(respond).toHaveBeenCalledTimes(3);
    expect(await respond.mock.calls[2]![0].json()).toEqual(visibility);
    expect(queryClient.getQueryData(queryKey)).toEqual({
      ...reordered,
      ...visibility,
    });
  });

  it("does not restore another user's preferences after clearing the session", async () => {
    const queryKey = UsersModule.getGetUserPreferencesQueryKey();
    const deferred = Promise.withResolvers<UserPreferencesResponseDto>();
    respond.mockReturnValue(deferred.promise);
    queryClient.setQueryData(queryKey, createStoredPreferences());

    const { result } = renderHook(useUpdateUserPreferences, {
      wrapper: createQueryClientWrapper(queryClient),
    });

    act(() => result.current.mutate({ hiddenGuildIds: ["guild-1"] }));
    await waitFor(() => expect(respond).toHaveBeenCalledOnce());
    queryClient.clear();
    const newPreferences = { ...createStoredPreferences(), userId: "user-2" };
    queryClient.setQueryData(queryKey, newPreferences);
    deferred.reject(new Error("Session expired"));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(queryClient.getQueryData(queryKey)).toEqual(newPreferences);
  });

  it("restores the previous cache entry when the mutation fails", async () => {
    const previousData = createStoredPreferences();
    const queryKey = UsersModule.getGetUserPreferencesQueryKey();
    const deferred = Promise.withResolvers<UserPreferencesResponseDto>();
    respond.mockReturnValue(deferred.promise);
    queryClient.setQueryData(queryKey, previousData);

    const { result } = renderHook(() => useUpdateUserPreferences(), {
      wrapper: createQueryClientWrapper(queryClient),
    });

    act(() => result.current.mutate({ hiddenGuildIds: ["guild-1"] }));
    expect(queryClient.getQueryData(queryKey)).toMatchObject({
      hiddenGuildIds: ["guild-1"],
    });

    await waitFor(() => expect(respond).toHaveBeenCalledOnce());
    deferred.reject(new Error("Request failed"));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(queryClient.getQueryData(queryKey)).toEqual(previousData);
  });

  it("replaces the cache with the server response after success", async () => {
    const previousData = createStoredPreferences();

    const serverData: UserPreferencesResponseDto = {
      ...previousData,
      theme: "updated",
      mutes: {
        players: [],
        npcs: [],
      },
    };

    respond.mockResolvedValue(serverData);
    queryClient.setQueryData(
      UsersModule.getGetUserPreferencesQueryKey(),
      previousData,
    );

    const { result } = renderHook(() => useUpdateUserPreferences(), {
      wrapper: createQueryClientWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({
        theme: "default",
      });
    });

    await waitFor(() => {
      expect(
        queryClient.getQueryData<UserPreferencesResponseDto>(
          UsersModule.getGetUserPreferencesQueryKey(),
        ),
      ).toEqual(serverData);
    });

    expect(result.current.isSuccess).toBe(true);
    expect(
      queryClient.getQueryState(UsersModule.getGetUserPreferencesQueryKey())
        ?.isInvalidated,
    ).toBe(false);
    expect(respond).toHaveBeenCalledTimes(1);
  });
});
