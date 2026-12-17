import { useGameStore } from "@/store/game.store";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { expect, it } from "vitest";
import {
  readyRoomOrganizerFixture,
  seedReadyRoomCache,
} from "@/features/party-finder/ready-room-fixtures";
import { deliverQueryNotifications } from "@/test/query-notifications";
import { mergeReadyRoomProjectionIntoCache } from "./use-ready-rooms-cache";
import {
  useCurrentCharacterReadyRoom,
  useOwnedReadyRoom,
  useHasOwnedReadyRoom,
  useReadyRoomsSynchronized,
} from "./use-ready-rooms";

it.each([
  [
    "owned room",
    useOwnedReadyRoom,
    { ...readyRoomOrganizerFixture, revision: 4 },
  ],
  ["owned room availability", useHasOwnedReadyRoom, true],
  [
    "character room",
    useCurrentCharacterReadyRoom,
    { room: { ...readyRoomOrganizerFixture, revision: 4 }, isOrganizer: true },
  ],
  ["synchronization", useReadyRoomsSynchronized, false],
] as const)(
  "does not render the %s observer for unrelated room revisions",
  async (_name, useSelection, updatedValue) => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    seedReadyRoomCache(client, [readyRoomOrganizerFixture]);
    const previousGame = useGameStore.getState().game;

    const { accountId, characterId } =
      readyRoomOrganizerFixture.organizerCharacter;

    setTestRuntimeGame({ hero: { accountId, characterId } });

    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    let renders = 0;

    const view = renderHook(
      () => {
        renders += 1;

        return useSelection();
      },
      { wrapper },
    );

    try {
      const initialRenders = renders;
      const initialValue = view.result.current;

      const { ownedParticipantIds: _owned, ...otherRoom } =
        readyRoomOrganizerFixture;

      await act(async () => {
        mergeReadyRoomProjectionIntoCache(
          {
            ...otherRoom,
            notificationId: "other-room",
            viewer: "PARTICIPANT",
            revision: 1,
          },
          client,
        );
        await deliverQueryNotifications();
      });

      expect(view.result.current).toBe(initialValue);
      expect(renders).toBe(initialRenders);
      await act(async () => {
        mergeReadyRoomProjectionIntoCache(
          { ...readyRoomOrganizerFixture, revision: 4 },
          client,
        );
        await deliverQueryNotifications();
      });

      expect(view.result.current).toEqual(updatedValue);
    } finally {
      view.unmount();
      client.clear();
      useGameStore.setState({ game: previousGame });
    }
  },
);

it("updates the character room when switching characters without a cache write", () => {
  const client = new QueryClient();
  const { ownedParticipantIds: _owned, ...room } = readyRoomOrganizerFixture;
  seedReadyRoomCache(client, [{ ...room, viewer: "PARTICIPANT" }]);
  const previousGame = useGameStore.getState().game;
  setTestRuntimeGame({
    hero: { accountId: "other-account", characterId: "other-character" },
  });

  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );

  const view = renderHook(useCurrentCharacterReadyRoom, { wrapper });

  try {
    expect(view.result.current.room).toBeNull();
    act(() =>
      setTestRuntimeGame({
        hero: {
          accountId: room.participants["participant-1"].character.accountId,
          characterId: room.participants["participant-1"].character.characterId,
        },
      }),
    );
    expect(view.result.current.room?.notificationId).toBe(room.notificationId);
    act(() =>
      setTestRuntimeGame({
        hero: { accountId: "other-account", characterId: "other-character" },
      }),
    );
    expect(view.result.current.room).toBeNull();
  } finally {
    view.unmount();
    client.clear();
    useGameStore.setState({ game: previousGame });
  }
});
