import { MEMBER_GUILD, MEMBER_SESSION } from "@/test/member-session-fixtures";
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { getGetUserLootlogConfigByAccountIdQueryKey } from "@lootlog/client/main";
import { getFreshCharacterCatchingGuildIds } from "@/hooks/api/use-lootlog-characters-config";
import { useCharacterCatchingSelection } from "@/hooks/use-character-catching-selection";
import { createQueryClientWrapper } from "@/test/query-client-wrapper";
import { configureApiClients } from "@lootlog/client/transport";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  configureGameClientPlatform,
  createGameRealtimeClient,
} from "@/lib/game-client-platform";
import { queryClient } from "@/lib/query-client";
import {
  captureRuntimeMessages,
  setTestRuntimeGame,
} from "@/test/test-runtime-window";
import { useSettingsSaveStatusStore } from "@/lib/settings-persistence/settings-save-status.store";
import { CatchingSettings } from "./catching-settings";

const characterConfig = (characterId: string, catchingGuildIds: string[]) => ({
  id: Number(characterId),
  userId: "discord-1",
  accountId: "202",
  characterId,
  catchingGuildIds,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const restores: Array<() => void> = [];

const queryKey = getGetUserLootlogConfigByAccountIdQueryKey({
  accountId: "202",
});

const wrapper = createQueryClientWrapper(queryClient);

const applyButton = () =>
  screen.getByRole("button", { name: "Zastosuj do wszystkich postaci" });

const serve = (read?: () => Promise<Response>, failedCharacterId?: string) => {
  const pendingWrites: Array<() => void> = [];
  const targets: string[] = [];

  const http: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    const path = decodeURIComponent(new URL(request.url).pathname);

    if (path.endsWith("/get-session")) return Response.json(MEMBER_SESSION);

    if (path === "/users/@me/guilds/accessible")
      return Response.json([MEMBER_GUILD]);

    if (path === "/users/@me/preferences")
      return Response.json({
        userId: "user",
        guildsOrder: [MEMBER_GUILD.id],
        hiddenGuildIds: [],
      });

    if (path === "/users/@me/lootlog-config/accounts/202") {
      if (request.method === "GET")
        return (
          read?.() ??
          Response.json({
            "101": characterConfig("101", []),
            "102": characterConfig("102", []),
          })
        );

      // SAFETY: the catching form writes one CreateOrUpdateLootlogCharacterConfigDto.
      const body = (await request.json()) as {
        characterId: string;
        catchingGuildIds: string[];
      };

      targets.push(body.characterId);
      await new Promise<void>((resolve) => pendingWrites.push(resolve));

      if (body.characterId === failedCharacterId)
        return new Response(null, { status: 500 });

      return Response.json(
        characterConfig(body.characterId, body.catchingGuildIds),
      );
    }

    return new Response(null, { status: 404 });
  };

  restores.push(
    configureGameClientPlatform({
      fetch: http,
      createRealtime: createGameRealtimeClient,
    }),
    configureApiClients({
      main: { baseUrl: "https://api.example.test", fetch: http },
    }),
  );

  return {
    pendingWrites,
    targets,
    release: () => {
      for (const resolve of pendingWrites.splice(0)) resolve();
    },
  };
};

const characterCard = (name: string) =>
  screen.getByRole("button", { name: new RegExp(`^${name} `) });

const isSaving = (card: HTMLElement) =>
  card.querySelector(".ll\\:animate-spin") !== null;

describe("CatchingSettings", () => {
  beforeEach(() => {
    window.localStorage.clear();
    queryClient.clear();
    queryClient.setDefaultOptions({ queries: { retry: false } });
    useSettingsSaveStatusStore.setState({ status: "idle", keyMarks: {} });
    setTestRuntimeGame({ hero: { accountId: "202", characterId: "101" } });
    queryClient.setQueryData(
      ["characters-v2", 202, "luvia", "pl"],
      [
        { id: 101, nick: "Alpha", lvl: 100, prof: "w", icon: "a.gif" },
        { id: 102, nick: "Beta", lvl: 90, prof: "m", icon: "b.gif" },
      ],
    );
  });

  afterEach(() => {
    for (const restore of restores.splice(0)) restore();
  });

  it("resolves a character's saving badge after the player switched to another character", async () => {
    const { pendingWrites, release } = serve();
    const user = userEvent.setup();

    render(<CatchingSettings />, { wrapper });

    await user.click(
      await screen.findByRole("button", { name: MEMBER_GUILD.name }),
    );
    await waitFor(() => expect(pendingWrites).toHaveLength(1));
    expect(isSaving(characterCard("Alpha"))).toBe(true);

    await user.click(characterCard("Beta"));
    expect(applyButton()).toBeDisabled();
    release();

    await waitFor(() => expect(isSaving(characterCard("Alpha"))).toBe(false));
    await waitFor(() => expect(applyButton()).toBeEnabled());
  });

  it("cannot copy an empty fallback while loading or after the account read fails", async () => {
    const read = Promise.withResolvers<Response>();
    serve(() => read.promise);
    render(<CatchingSettings />, { wrapper });
    expect(applyButton()).toBeDisabled();
    read.resolve(new Response(null, { status: 500 }));
    await waitFor(() =>
      expect(queryClient.getQueryState(queryKey)?.status).toBe("error"),
    );
    expect(applyButton()).toBeDisabled();
  });

  it("locks all pickers during apply-to-all, preserves partial saves on refresh failure and retries only rejected targets", async () => {
    const messages = captureRuntimeMessages();
    queryClient.setQueryData(queryKey, {
      "101": characterConfig("101", [MEMBER_GUILD.id]),
      "102": characterConfig("102", []),
    });

    const { pendingWrites, targets, release } = serve(
      async () => new Response(null, { status: 500 }),
      "102",
    );

    const user = userEvent.setup();
    render(<CatchingSettings />, { wrapper });

    const warning = renderHook(() => useCharacterCatchingSelection("101"), {
      wrapper,
    });

    await user.click(characterCard("Beta"));
    await user.click(applyButton());
    await waitFor(() => expect(pendingWrites).toHaveLength(2));
    expect(getFreshCharacterCatchingGuildIds("202", "101")).toBeUndefined();
    await waitFor(() =>
      expect(warning.result.current.isConfigLoading).toBe(true),
    );
    release();
    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    expect(messages).toEqual([
      "Zaktualizowano 1/2 postaci. Część zmian się nie udała.",
    ]);
    expect(queryClient.getQueryData(queryKey)).toEqual({
      "101": characterConfig("101", []),
      "102": characterConfig("102", []),
    });
    expect(getFreshCharacterCatchingGuildIds("202", "101")).toBeUndefined();
    expect(applyButton()).toBeDisabled();
    act(() => useSettingsSaveStatusStore.getState().retry?.());
    await waitFor(() => expect(targets).toEqual(["101", "102", "102"]));
    release();
    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  });
});
