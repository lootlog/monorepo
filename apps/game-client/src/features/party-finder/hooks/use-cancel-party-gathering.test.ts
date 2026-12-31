import { createChatMessage } from "@/test/chat-fixtures";
import { readReadyRoomCache } from "@/features/party-finder/hooks/use-ready-rooms";
import { configureApiClients } from "@lootlog/client/transport";
import type { PartyReadyRoomProjection } from "@lootlog/schema/party-ready-room";
import { useWindowsStore } from "@/store/windows.store";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, it, expect, beforeEach, onTestFinished } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { useCancelPartyGathering } from "./use-cancel-party-gathering";
import { seedReadyRoomCache } from "@/features/party-finder/ready-room-fixtures";
import { getGetChatMessagesQueryKey } from "@lootlog/client/main";

const requests: Request[] = [];

let ownedReadyRoom: PartyReadyRoomProjection;

function createWrapper(
  queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  }),
) {
  seedReadyRoomCache(queryClient, [ownedReadyRoom]);

  return {
    queryClient,
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children),
  };
}

describe("useCancelPartyGathering", () => {
  beforeEach(() => {
    requests.length = 0;
    useWindowsStore.getState().setOpen("party-finder", true);

    const restore = configureApiClients({
      main: {
        baseUrl: "https://api.example.test",
        fetch: (input, init) => {
          requests.push(new Request(input, init));

          return Promise.resolve(
            Response.json({
              schemaVersion: 3,
              type: "REMOVE",
              notificationId: "notif-123",
              revision: 2,
            }),
          );
        },
      },
    });

    onTestFinished(restore);
    ownedReadyRoom = {
      schemaVersion: 3,
      notificationId: "notif-123",
      organizerDiscordId: "user-1",
      organizerCharacter: {
        nick: "Test",
        lvl: 100,
        prof: "w",
        characterId: "1",
        accountId: "1",
        icon: "test.gif",
      },
      guildIds: ["guild-1"],
      world: "luvia",
      status: "ACTIVE",
      revision: 1,
      createdAt: "2026-07-13T10:00:00.000Z",
      updatedAt: "2026-07-13T10:00:00.000Z",
      expiresAt: "2026-07-13T10:30:00.000Z",
      viewer: "ORGANIZER",
      participants: {},
      ownedParticipantIds: [],
    };
  });

  it("cancels with the current revision and removes the local projection", async () => {
    const { queryClient, wrapper } = createWrapper();

    const { result } = renderHook(() => useCancelPartyGathering(), {
      wrapper,
    });

    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(requests).toHaveLength(1);
    expect(requests[0]?.url).toContain("notif-123");
    expect(await requests[0]?.json()).toEqual({ expectedRevision: 1 });
    expect(readReadyRoomCache(queryClient)).toMatchObject({
      projections: {},
      roomVersions: {
        "notif-123": { revision: 2, presence: "REMOVED" },
      },
    });
    expect(useWindowsStore.getState()["party-finder"].open).toBe(false);
  });

  it("invalidates affected chat histories after cancellation", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });

    const chatQueryKey = getGetChatMessagesQueryKey({
      guildId: "guild-1",
    });

    queryClient.setQueryData(chatQueryKey, [createChatMessage()]);

    const { result } = renderHook(() => useCancelPartyGathering(), {
      wrapper: createWrapper(queryClient).wrapper,
    });

    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(queryClient.getQueryState(chatQueryKey)?.isInvalidated).toBe(true);
  });
});
