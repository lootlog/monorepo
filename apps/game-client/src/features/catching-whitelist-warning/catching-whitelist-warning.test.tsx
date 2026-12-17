import { act, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { configureApiClients } from "@lootlog/client/transport";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  configureGameClientPlatform,
  createGameRealtimeClient,
} from "@/lib/game-client-platform";
import { queryClient } from "@/lib/query-client";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { useWindowsStore } from "@/store/windows.store";
import {
  resetReauthentication,
  useReauthenticationStore,
} from "@/store/reauthentication.store";
import { useSetupChecklist } from "@/features/setup-checklist/use-setup-checklist";
import { CatchingWhitelistWarning } from "./catching-whitelist-warning";

const MEMBER_GUILD = {
  id: "guild-1",
  name: "Test guild",
  icon: null,
  ownerId: "discord-1",
  publicStatsCardEnabled: false,
  hasLootlogAccess: true,
  isAccessDataStale: false,
};

const SESSION = {
  user: {
    id: "user",
    discordId: "discord-1",
    name: "Tester",
    email: "member@example.test",
    emailVerified: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  session: {
    id: "session",
    userId: "user",
    expiresAt: "2099-01-01T00:00:00.000Z",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
};

const restores: Array<() => void> = [];

const serve = ({
  guilds,
  catchingGuildIds,
}: {
  guilds: (typeof MEMBER_GUILD)[];
  catchingGuildIds?: string[];
}) => {
  const http: typeof fetch = async (input, init) => {
    const path = decodeURIComponent(
      new URL(new Request(input, init).url).pathname,
    );

    if (path.endsWith("/get-session")) return Response.json(SESSION);

    if (path === "/users/@me/guilds/accessible") return Response.json(guilds);

    if (path === "/users/@me/preferences")
      return Response.json({
        userId: "user",
        guildsOrder: guilds.map((guild) => guild.id),
        hiddenGuildIds: [],
      });

    if (path === "/users/@me/lootlog-config/accounts/202")
      return Response.json(
        catchingGuildIds
          ? {
              "101": {
                id: 1,
                userId: "discord-1",
                accountId: "202",
                characterId: "101",
                catchingGuildIds,
                createdAt: "2026-01-01T00:00:00.000Z",
                updatedAt: "2026-01-01T00:00:00.000Z",
              },
            }
          : {},
      );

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
};

const isWarningOpen = () =>
  useWindowsStore.getState()["catching-whitelist-warning"].open;

const renderWarning = () =>
  renderHook(() => useSetupChecklist().steps, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <CatchingWhitelistWarning />
        {children}
      </QueryClientProvider>
    ),
  });

describe("CatchingWhitelistWarning", () => {
  beforeEach(() => {
    window.localStorage.clear();
    queryClient.clear();
    queryClient.setDefaultOptions({ queries: { retry: false } });
    setTestRuntimeGame({ hero: { accountId: "202", characterId: "101" } });
    useWindowsStore.setState((state) => ({
      ...state,
      "catching-whitelist-warning": {
        ...state["catching-whitelist-warning"],
        open: false,
      },
      "backend-preferences-warning": {
        ...state["backend-preferences-warning"],
        open: false,
      },
    }));
  });

  afterEach(() => {
    for (const restore of restores.splice(0)) restore();
    resetReauthentication();
  });

  it("waits until any other notice closes", async () => {
    useWindowsStore.getState().setOpen("backend-preferences-warning", true);
    serve({ guilds: [MEMBER_GUILD] });
    const { result } = renderWarning();

    await waitFor(() =>
      expect(result.current).toContainEqual({ id: "catching", status: "todo" }),
    );
    expect(isWarningOpen()).toBe(false);

    act(() =>
      useWindowsStore.getState().setOpen("backend-preferences-warning", false),
    );
    await waitFor(() => expect(isWarningOpen()).toBe(true));
  });

  it("asks a character with a saved scope once, until the player confirms it", async () => {
    const user = userEvent.setup();
    serve({ guilds: [MEMBER_GUILD], catchingGuildIds: ["guild-1"] });
    const view = renderWarning();

    await waitFor(() => expect(isWarningOpen()).toBe(true));
    expect(
      await screen.findByRole("button", { name: /Test guild/, pressed: true }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Gotowe" }));
    expect(isWarningOpen()).toBe(false);

    view.unmount();
    const { result } = renderWarning();
    await waitFor(() =>
      expect(result.current).toContainEqual({ id: "catching", status: "done" }),
    );
    expect(isWarningOpen()).toBe(false);
  });

  it("stays closed for a player without any Lootlog", async () => {
    serve({ guilds: [] });
    const { result } = renderWarning();

    await waitFor(() =>
      expect(result.current).toContainEqual({
        id: "join-lootlog",
        status: "todo",
      }),
    );
    expect(isWarningOpen()).toBe(false);
  });

  it("asks to sign in again while the session needs reauthentication", async () => {
    useReauthenticationStore.setState({ required: true });
    serve({ guilds: [MEMBER_GUILD], catchingGuildIds: ["guild-1"] });
    const { result } = renderWarning();

    await waitFor(() =>
      expect(result.current).toContainEqual({ id: "sign-in", status: "todo" }),
    );
    expect(isWarningOpen()).toBe(false);
  });

  it("asks a new character right away, while the first-run checklist is still shown", async () => {
    serve({ guilds: [MEMBER_GUILD] });
    renderWarning();

    await waitFor(() => expect(isWarningOpen()).toBe(true));
  });
});
