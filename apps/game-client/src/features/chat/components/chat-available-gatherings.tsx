import { cn } from "cn";
import { ChatGatheringJoinButton } from "./chat-gathering-join-button";
import { ChatGatheringCardView } from "./chat-gathering-card-view";
import { ChatOwnGatheringBar } from "./chat-own-gathering-bar";
import type {
  PartyReadyRoomProjection,
  PartyGatheringSummary,
} from "@lootlog/schema/party-ready-room";
import { GatheringPartyCounter } from "@/components/common/gathering-party-counter";
import { ChatGatheringHideButton } from "./chat-gathering-hide-button";
import { UserPlus, LoaderCircle, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@/i18n/translation";
import { Button } from "@/components/ui/button";
import { getSummaryOrganizer } from "@/features/chat/party-gathering-organizer";

type Props = {
  candidates: PartyGatheringSummary[];
  target: PartyGatheringSummary | null;
  room: PartyReadyRoomProjection | null;
  roomSummary?: PartyGatheringSummary;
  pending: boolean;
  joinedRoomId?: string;
  stale: boolean;
  organizer?: boolean;
  hasOwnGathering?: boolean;
  onApply: (candidate: PartyGatheringSummary) => void;
  onHide: (candidate: PartyGatheringSummary) => void;
};

export function ChatAvailableGatherings({
  candidates,
  target,
  room,
  roomSummary,
  pending,
  joinedRoomId,
  stale,
  organizer = false,
  hasOwnGathering = false,
  onApply,
  onHide,
}: Props) {
  const { t } = useTranslation("chat");
  const [expanded, setExpanded] = useState(false);

  const availableCandidates = [
    ...(target && !room ? [target] : []),
    ...candidates.filter(
      (candidate) =>
        candidate.notificationId !== room?.notificationId &&
        (room || candidate.notificationId !== target?.notificationId),
    ),
  ];

  const visibleCandidateCount = room && !organizer ? 0 : 1;

  const remainingCount = Math.max(
    0,
    availableCandidates.length - visibleCandidateCount,
  );

  const currentRoom = room && (
    <li
      key={room.notificationId}
      className="ll:min-w-0 ll:border-t ll:border-x-0 ll:border-b-0 ll:border-separator ll:first:border-t-0"
    >
      <div className={organizer ? "ll:px-1.5 ll:py-0.5" : ""}>
        <ChatOwnGatheringBar
          room={room}
          organizer={organizer}
          summary={roomSummary}
          stale={stale}
          justJoined={room.notificationId === joinedRoomId}
        />
      </div>
    </li>
  );

  return (
    <ul
      className={cn(
        "ll:m-0 ll:flex ll:min-w-0 ll:max-h-64 ll:flex-col ll:list-none ll:overflow-auto ll:p-0",
        organizer && "ll:bg-gathering",
      )}
    >
      {!organizer && currentRoom}
      {(expanded
        ? availableCandidates
        : availableCandidates.slice(0, visibleCandidateCount)
      ).map((candidate) => {
        const candidateJoinButton = (
          <div className="ll:flex ll:shrink-0 ll:items-center ll:gap-1">
            {pending ? (
              <LoaderCircle size={16} aria-hidden className="ll:animate-spin" />
            ) : (
              <UserPlus size={16} aria-hidden />
            )}
          </div>
        );

        return (
          <li
            key={candidate.notificationId}
            className="ll:min-w-0 ll:border-t ll:border-x-0 ll:border-b-0 ll:border-separator ll:first:border-t-0"
          >
            <ChatGatheringCardView
              organizer={getSummaryOrganizer(candidate)}
              organizerDiscordId={candidate.organizerDiscordId}
              organizerMapName={candidate.organizerMapName}
              expiresAt={candidate.expiresAt}
              guildIds={candidate.guildIds}
              counters=<GatheringPartyCounter
                partyState={candidate.partyState}
                stale={stale}
              />
              details={{ ...candidate, action: candidateJoinButton }}
              menu=<ChatGatheringHideButton
                pending={pending}
                onHide={() => onHide(candidate)}
              />
              control=<ChatGatheringJoinButton
                pending={pending}
                disabled={stale || Boolean(room) || hasOwnGathering}
                featured={
                  !room && candidate.notificationId === target?.notificationId
                }
                onClick={() => onApply(candidate)}
              />
            />
          </li>
        );
      })}
      {remainingCount > 0 && (
        <li>
          <Button
            size="xs"
            type="button"
            variant="ghost"
            className="ll:w-full ll:h-7 ll:gap-1 ll:rounded-none ll:border-0 ll:border-t ll:border-separator-subtle ll:text-[10px]"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <ChevronUp size={12} aria-hidden />
            ) : (
              <ChevronDown size={12} aria-hidden />
            )}
            {expanded
              ? t("gatherings.collapse")
              : t("gatherings.more", { count: remainingCount })}
          </Button>
        </li>
      )}
      {organizer && currentRoom}
    </ul>
  );
}
