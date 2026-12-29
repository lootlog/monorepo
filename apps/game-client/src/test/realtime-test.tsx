import { stubMargonemAccountFetch } from "@/test/margonem-account-fetch";
import { act, waitFor } from "@testing-library/react";
import {
  createSettingsDocuments,
  readSeededSettingsDocuments,
} from "./settings-documents-fixtures";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { onTestFinished, vi, expect } from "vitest";
import { RealtimeClient } from "@lootlog/client/realtime";
import type { AccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import type { ServerEvent } from "@lootlog/protocol/realtime";
import { configureApiClients } from "@lootlog/client/transport";
import { authClient } from "@/lib/auth-client";
import { SocketProvider } from "@/contexts/socket-context";
import { realtimeAccessPolicyObservers } from "@/composition/feature-observers";
import { configureGameClientPlatform } from "@/lib/game-client-platform";
import { disposeSocket, getSocket } from "@/lib/socket";
import { queryClient } from "@/lib/query-client";
import { ownerAccessPolicy, RealtimeWire } from "@/test/realtime-wire";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { useGameStore } from "@/store/game.store";
import { useGlobalStore } from "@/store/global.store";
import { useNotificationsStore } from "@/store/notifications.store";

export const acceptAppJoin = async (wire: RealtimeWire) => {
  await waitFor(() =>
    expect(
      wire.frames.some(
        (frame) => "type" in frame && frame.type === "session.join",
      ),
    ).toBe(true),
  );

  const join = wire.frames.findLast(
    (frame) => "type" in frame && frame.type === "session.join",
  );

  if (!join || !("requestId" in join) || !join.requestId)
    throw new Error("Expected the initialized character's join request");
  const requestId = join.requestId;
  await act(() =>
    wire.receive({
      v: 1,
      requestId,
      status: "success",
      data: {
        connectionId: "test",
        organizationIds: ["guild-1"],
        subscriptionScopes: [],
        accessPolicy: ownerAccessPolicy(["guild-1"]),
      },
    }),
  );
  await waitFor(() =>
    expect(useGlobalStore.getState().socketState.joined).toBe(true),
  );
};

export const createRealtimeTest = () => {
  disposeSocket();
  queryClient.clear();
  queryClient.setDefaultOptions({ queries: { retry: false } });
  useGlobalStore.setState({ gameState: { gameInitialized: false } });
  useNotificationsStore.getState().clearNotifications();
  setTestRuntimeGame({
    hero: {
      accountId: "1",
      characterId: "1",
      name: "Current Hero",
      level: 300,
    },
  });
  const wire = new RealtimeWire();

  const realtime = new RealtimeClient({
    url: "https://gateway.example.test",
    webSocketFactory: () => wire,
  });

  const memberRequest = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(Response.json(null)));

  const chatHistoryRequest = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(Response.json([])));

  const requests: string[] = [];
  let sessionDiscordId: string | null = null;

  const externalFetch = stubMargonemAccountFetch();

  const http: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    requests.push(url.pathname);

    if (url.pathname.endsWith("/get-session"))
      return Response.json(
        sessionDiscordId
          ? {
              user: {
                id: "user",
                name: "Current member",
                email: "member@example.test",
                emailVerified: true,
                discordId: sessionDiscordId,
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
            }
          : null,
      );

    if (url.pathname === "/preferences")
      return Response.json(
        readSeededSettingsDocuments(queryClient) ?? createSettingsDocuments(),
      );

    if (url.pathname.endsWith("/members/summary")) return Response.json([]);

    if (url.pathname.endsWith("/chat-messages"))
      return await chatHistoryRequest(input, init);

    if (url.pathname.endsWith("/members/@me"))
      return await memberRequest(input, init);
    throw new Error(`Unexpected HTTP request: ${url.pathname}`);
  };

  const restorePlatform = configureGameClientPlatform({
    fetch: http,
    createRealtime: () => realtime,
  });

  const restoreApi = configureApiClients({
    main: { baseUrl: "https://api.example.test", fetch: http },
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <SocketProvider accessPolicyObservers={realtimeAccessPolicyObservers}>
        {children}
      </SocketProvider>
    </QueryClientProvider>
  );

  const receive = async (...events: ServerEvent[]) => {
    if (events.length === 0) return;
    await act(async () => {
      const received = Promise.withResolvers<void>();
      let remaining = events.length;

      const unsubscribe = realtime.subscribe(() => {
        remaining -= 1;

        if (remaining === 0) received.resolve();
      });

      events.forEach((event) => wire.receive(event));
      await received.promise;
      unsubscribe();
    });
  };

  const open = (connectionId = "connection-1") =>
    act(() => {
      wire.open();
      wire.receive({ v: 1, type: "session.hello", data: { connectionId } });
    });

  const expectJoinRequest = (firstFrame: number) => {
    if (
      !wire.frames
        .slice(firstFrame)
        .some((frame) => "type" in frame && frame.type === "session.join")
    )
      throw new Error("Waiting for join request");
  };

  const join = async (
    organizationIds = ["guild-1"],
    accessPolicy?: AccessPolicySnapshot,
    lootSettingsGuildIds: string[] = [],
  ) => {
    await act(async () => {
      if (realtime.state === "ready") {
        getSocket().disconnect();
        getSocket().connect();
        open();
      }

      if (!getSocket().connected) {
        getSocket().connect();
        open();
      }

      wire.receive({
        v: 1,
        type: "session.hello",
        data: { connectionId: "connection-1" },
      });
      const firstFrame = wire.frames.length;
      const game = useGameStore.getState().game;

      if (!game) throw new Error("Expected game character before join");

      const joined = getSocket().join({
        world: game.world,
        name: game.hero.name,
        lvl: game.hero.level,
        icon: game.hero.icon,
        characterId: game.hero.characterId,
        accountId: game.hero.accountId,
        prof: game.hero.profession,
        clan: game.hero.clan,
      });

      await vi.waitFor(() => expectJoinRequest(firstFrame));

      const request = wire.frames.findLast(
        (frame) => "type" in frame && frame.type === "session.join",
      );

      if (!request || !("requestId" in request) || !request.requestId)
        throw new Error("Expected join request");
      wire.receive({
        v: 1,
        requestId: request.requestId,
        status: "success",
        data: {
          connectionId: "connection-1",
          organizationIds,
          subscriptionScopes: [],
          lootSettingsGuildIds,
          accessPolicy: accessPolicy ?? ownerAccessPolicy(organizationIds),
        },
      });
      await joined;
    });
  };

  onTestFinished(() => {
    externalFetch.mockRestore();
    disposeSocket();
    restorePlatform();
    restoreApi();
    queryClient.clear();
    useNotificationsStore.getState().clearNotifications();
  });

  const setSessionDiscordId = (id: string | null) => {
    sessionDiscordId = id;
    authClient.$store.notify("$sessionSignal");
  };

  return {
    setSessionDiscordId,
    wrapper,
    queryClient,
    wire,
    realtime,
    requests,
    memberRequest,
    chatHistoryRequest,
    receive,
    open,
    join,
  };
};
