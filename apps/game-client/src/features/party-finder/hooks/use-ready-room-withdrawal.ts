import {
  decodePartyReadyRoomClientUpdate,
  type PartyReadyRoomProjection,
} from "@lootlog/schema/party-ready-room";
import { useMutation } from "@tanstack/react-query";
import { getCurrentReadyRoomCharacterIdentity } from "@/features/party-finder/ready-room-character-identity";
import { withdrawFromReadyRoom } from "@lootlog/client/main";
import { selectReadyRoomParticipantForCharacter } from "@/features/party-finder/ready-room-cache";
import { useReadyRoomsCache } from "@/features/party-finder/hooks/use-ready-rooms-cache";

export const useReadyRoomWithdrawal = (
  room: PartyReadyRoomProjection | null,
) => {
  const participant = room
    ? selectReadyRoomParticipantForCharacter(
        room,
        getCurrentReadyRoomCharacterIdentity(),
      )
    : null;

  const { applyUpdate } = useReadyRoomsCache();

  // oxlint-disable-next-line react-doctor/query-mutation-missing-invalidation -- onSuccess applies the returned ready room update to the ready rooms cache
  const { mutateAsync, isPending: isWithdrawing } = useMutation({
    mutationFn: ({
      notificationId,
      participantId,
    }: {
      notificationId: string;
      participantId: string;
    }) => withdrawFromReadyRoom({ notificationId }, { participantId }),
    onSuccess: (update) => {
      applyUpdate(decodePartyReadyRoomClientUpdate(update));
    },
  });

  const withdraw = () => {
    if (!room || !participant || isWithdrawing) return;

    return mutateAsync({
      notificationId: room.notificationId,
      participantId: participant.participantId,
    });
  };

  return { isWithdrawing, participant, withdraw };
};
