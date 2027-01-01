import { useEffect, useRef } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { usePartyStore } from "@/store/party.store";
import { useGameStore } from "@/store/game.store";
import { getCurrentReadyRoomCharacterIdentity } from "@/features/party-finder/ready-room-character-identity";
import { useGlobalStore } from "@/store/global.store";
import {
  areReadyRoomsSynchronized,
  readReadyRoomCache,
  useOwnedReadyRoom,
  useReadyRoomsSynchronized,
} from "@/features/party-finder/hooks/use-ready-rooms";
import { mergeReadyRoomProjectionIntoCache } from "@/features/party-finder/hooks/use-ready-rooms-cache";
import {
  characterIdentitiesMatch,
  selectOwnedReadyRoom,
} from "@/features/party-finder/ready-room-cache";
import {
  createReadyRoomPartyReporter,
  type ReadyRoomPartyObservation,
} from "@/features/party-finder/ready-room-party-reporter";

function readObservation(
  client: QueryClient,
): ReadyRoomPartyObservation | null {
  const room = selectOwnedReadyRoom(readReadyRoomCache(client));
  const currentCharacter = getCurrentReadyRoomCharacterIdentity();
  const { connected, joined } = useGlobalStore.getState().socketState;
  const { members, status } = usePartyStore.getState();

  if (
    !room ||
    !connected ||
    !joined ||
    !areReadyRoomsSynchronized(client) ||
    status !== "ready" ||
    !characterIdentitiesMatch(currentCharacter, room.organizerCharacter)
  )
    return null;

  const memberCharacterIds = [
    ...new Set(members.map(({ characterId }) => characterId)),
  ].sort();

  const mapName = useGameStore.getState().game?.map.name;

  return {
    scope: JSON.stringify([
      room.notificationId,
      [...room.guildIds].sort(),
      room.world,
      room.organizerDiscordId,
      currentCharacter.accountId,
      currentCharacter.characterId,
      useGameStore.getState().game?.world,
    ]),
    notificationId: room.notificationId,
    body: {
      expectedRevision: room.revision,
      memberCharacterIds,
      members: memberCharacterIds.flatMap((characterId) => {
        const member = members.find(
          (entry) => entry.characterId === characterId,
        );

        return member
          ? [
              {
                characterId,
                nick: member.name,
                icon: member.icon,
                prof: member.profession ?? undefined,
              },
            ]
          : [];
      }),
      organizerAccountId: currentCharacter.accountId,
      organizerCharacterId: currentCharacter.characterId,
      ...(mapName && { organizerMapName: mapName }),
    },
  };
}

export function usePartyReadyRoomObserver(): void {
  const queryClient = useQueryClient();
  const ownedReadyRoom = useOwnedReadyRoom();
  const readyRoomsSynchronized = useReadyRoomsSynchronized();
  const { connected, joined } = useGlobalStore((state) => state.socketState);

  const observing =
    ownedReadyRoom !== null && connected && joined && readyRoomsSynchronized;

  const reportedPartyMembers = usePartyStore((state) =>
    observing
      ? JSON.stringify(
          state.members.map(({ characterId, name, icon, profession }) => [
            characterId,
            name,
            icon,
            profession,
          ]),
        )
      : null,
  );

  const partyStatus = usePartyStore((state) =>
    observing ? state.status : null,
  );

  const accountId = useGameStore((state) => state.game?.hero.accountId);
  const characterId = useGameStore((state) => state.game?.hero.characterId);
  const world = useGameStore((state) => state.game?.world);

  const mapName = useGameStore((state) =>
    observing ? state.game?.map.name : undefined,
  );

  const reporter = useRef<ReturnType<
    typeof createReadyRoomPartyReporter
  > | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- creates the ready room party reporter while mounted
  useEffect(() => {
    const current = createReadyRoomPartyReporter(
      () => readObservation(queryClient),
      (projection) =>
        mergeReadyRoomProjectionIntoCache(projection, queryClient),
    );

    reporter.current = current;

    return () => {
      reporter.current = null;
      current.dispose();
    };
  }, [queryClient]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- flushes the party observation to the ready room reporter
  useEffect(() => {
    reporter.current?.flush();
  }, [
    queryClient,
    ownedReadyRoom,
    reportedPartyMembers,
    partyStatus,
    connected,
    joined,
    readyRoomsSynchronized,
    accountId,
    characterId,
    world,
    mapName,
  ]);
}
