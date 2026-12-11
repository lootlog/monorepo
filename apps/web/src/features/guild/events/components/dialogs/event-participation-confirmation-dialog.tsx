import { useGuildAccessPolicy } from "@/hooks/api/use-guild-permissions";
import { canJoinEvent } from "../../utils/event-access";
import { EventParticipationConfirmationDialogContent } from "./event-participation-confirmation-dialog-content";

interface EventParticipationConfirmationDialogProps {
  guildId?: string;
  eventId?: string;
}

export const EventParticipationConfirmationDialog = ({
  guildId,
  eventId,
}: EventParticipationConfirmationDialogProps) => {
  const { data: accessPolicy } = useGuildAccessPolicy(guildId ?? "");

  if (!guildId || !eventId || !canJoinEvent(accessPolicy)) {
    return null;
  }

  return (
    <EventParticipationConfirmationDialogContent
      key={`${guildId}:${eventId}`}
      guildId={guildId}
      eventId={eventId}
    />
  );
};
