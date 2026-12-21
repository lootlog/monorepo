import type { PartyReadyRoomOrganizerProjection } from "@lootlog/schema/party-ready-room";
import { useTranslation } from "@/i18n/translation";
import { EmptyState } from "@/components/empty-state";
import { ScrollArea } from "@/components/ui/scroll-area";
import { selectParticipantsOutsideParty } from "@/features/party-finder/ready-room-cache";
import { ReadyRoomParticipantItem } from "@/features/party-finder/components/ready-room-participant-item";

type ReadyRoomParticipantsListProps = {
  room: PartyReadyRoomOrganizerProjection;
};

export function ReadyRoomParticipantsList({
  room,
}: ReadyRoomParticipantsListProps) {
  const { t } = useTranslation("partyFinder");
  const participants = Object.values(room.participants);

  const waitingParticipants = selectParticipantsOutsideParty(room);

  if (waitingParticipants.length === 0) {
    return (
      <EmptyState
        className="ll:flex-1"
        title={t("list.waiting")}
        description={participants.length > 0 ? t("list.allInParty") : undefined}
      />
    );
  }

  return (
    <ScrollArea className="ll:flex-1">
      <ul className="ll:m-0 ll:list-none ll:p-0">
        {waitingParticipants.map((participant) => (
          <li key={participant.participantId}>
            <ReadyRoomParticipantItem room={room} participant={participant} />
          </li>
        ))}
      </ul>
    </ScrollArea>
  );
}
