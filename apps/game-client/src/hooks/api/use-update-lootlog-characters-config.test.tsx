import { createQueryClientWrapper } from "@/test/query-client-wrapper";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { useGameStore } from "@/store/game.store";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { createTimerHttpFixture } from "@/test/timer-http-fixtures";
import { getGetUserLootlogConfigByAccountIdQueryKey } from "@lootlog/client/main";
import { queryClient } from "@/lib/query-client";
import { useSettingsSaveStatusStore } from "@/lib/settings-persistence/settings-save-status.store";
import { getFreshCharacterCatchingGuildIds } from "./use-lootlog-characters-config";
import { useUpdateLootlogCharactersConfig } from "./use-update-lootlog-characters-config";

it("waits for canonical identity before submitting character config", async () => {
  const savedEntry = {
    userId: "user-1",
    accountId: "202",
    characterId: "101",
    catchingGuildIds: ["12"],
  };

  const fixture = createTimerHttpFixture(() => Response.json(savedEntry));
  onTestFinished(fixture.cleanup);
  useGameStore.getState().clearGame();

  const { result } = renderHook(() => useUpdateLootlogCharactersConfig(), {
    wrapper: fixture.wrapper,
  });

  await expect(
    act(() =>
      result.current.mutateAsync({ catchingGuildIds: [], characterId: "101" }),
    ),
  ).rejects.toThrow("Canonical game identity is unavailable");
  expect(fixture.requests).toHaveLength(0);
  setTestRuntimeGame({ hero: { accountId: "202" } });
  await act(() =>
    result.current.mutateAsync({
      catchingGuildIds: ["12"],
      characterId: "101",
    }),
  );
  expect(fixture.requests).toHaveLength(1);
  expect(new URL(fixture.requests[0]!.url).pathname).toContain("202");
  expect(await fixture.requests[0]!.json()).toEqual({
    catchingGuildIds: ["12"],
    characterId: "101",
  });

  const queryKey = getGetUserLootlogConfigByAccountIdQueryKey({
    accountId: "202",
  });

  expect(fixture.queryClient.getQueryData(queryKey)).toEqual({
    "101": savedEntry,
  });
  expect(fixture.queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
});

it.each([false, true])(
  "restores the original catching scope and keeps it unconfirmed after a failed removal (other character saved: %s)",
  async (otherSaved) => {
    const secondCharacter = {
      userId: "user-1",
      accountId: "202",
      characterId: "102",
      catchingGuildIds: ["13"],
    };

    const fixture = createTimerHttpFixture(async (request) => {
      const body = await request.clone().json();

      return otherSaved && body.characterId === "102"
        ? Response.json(secondCharacter)
        : new Response(null, { status: 500 });
    });

    onTestFinished(fixture.cleanup);
    setTestRuntimeGame({ hero: { accountId: "202" } });

    const queryKey = getGetUserLootlogConfigByAccountIdQueryKey({
      accountId: "202",
    });

    queryClient.setQueryData(queryKey, { "101": { catchingGuildIds: ["12"] } });
    onTestFinished(() => queryClient.clear());

    const { result } = renderHook(() => useUpdateLootlogCharactersConfig(), {
      wrapper: createQueryClientWrapper(queryClient),
    });

    act(() => {
      result.current.mutate({ catchingGuildIds: [], characterId: "101" });
      result.current.mutate(
        otherSaved
          ? { catchingGuildIds: ["13"], characterId: "102" }
          : { catchingGuildIds: ["12"], characterId: "101" },
      );
    });
    await waitFor(() => expect(fixture.requests).toHaveLength(2));
    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    expect(getFreshCharacterCatchingGuildIds("202", "101")).toBeUndefined();
    expect(queryClient.getQueryData(queryKey)).toEqual({
      "101": { catchingGuildIds: ["12"] },
      ...(otherSaved && { "102": secondCharacter }),
    });
    expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
    expect(useSettingsSaveStatusStore.getState().status).toBe("error");

    act(() => useSettingsSaveStatusStore.getState().retry?.());
    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    expect(fixture.requests).toHaveLength(3);
    expect(await fixture.requests[2]!.clone().json()).toEqual({
      catchingGuildIds: otherSaved ? [] : ["12"],
      characterId: "101",
    });
  },
);
