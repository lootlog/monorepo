import { ChatGatheringCardView } from "./chat-gathering-card-view";
import { ChatGatheringInviteButton } from "./chat-gathering-invite-button";
import { ChatGatheringJoinButton } from "./chat-gathering-join-button";
import { GatheringPartyCounter } from "@/components/common/gathering-party-counter";
import { Check, LoaderCircle } from "lucide-react";
import { ChatOwnGatheringOrganizerBar } from "./chat-own-gathering-organizer-bar";
import { useState } from "react";
import { useTranslation } from "@/i18n/translation";
import type {
  PartyReadyRoomProjection,
  PartyGatheringSummary,
} from "@lootlog/schema/party-ready-room";
import { useReadyRoomWithdrawal } from "@/features/party-finder/hooks/use-ready-room-withdrawal";
import { useCancelPartyGathering } from "@/features/party-finder/hooks/use-cancel-party-gathering";
import { useGatheringPartyState } from "@/components/common/use-gathering-party-state";
import { getRoomOrganizer } from "@/features/chat/party-gathering-organizer";

function getLatestDetails(
  room: PartyReadyRoomProjection,
  summary: PartyGatheringSummary | undefined,
) {
  return summary && (summary.revision ?? 0) > room.revision ? summary : room;
}

export function ChatOwnGatheringBar({
  room,
  organizer,
  summary,
  stale,
  justJoined = false,
}: {
  room: PartyReadyRoomProjection;
  organizer: boolean;
  summary?: PartyGatheringSummary;
  stale?: boolean;
  justJoined?: boolean;
}) {
  const { t } = useTranslation("chat");
  const cancellation = useCancelPartyGathering();
  const withdrawal = useReadyRoomWithdrawal(room);
  const [inviteFailed, setInviteFailed] = useState(false);
  const [withdrawFailed, setWithdrawFailed] = useState(false);

  const latest = getLatestDetails(room, summary);
  const partyState = latest.partyState ?? summary?.partyState;
  const { observation, isStale } = useGatheringPartyState(partyState, stale);

  const counts = { partyState, stale };

  const participationButton = organizer ? (
    <ChatGatheringInviteButton onErrorChange={setInviteFailed} />
  ) : (
    <ChatGatheringJoinButton
      pending={withdrawal.isWithdrawing}
      disabled={!withdrawal.participant}
      status={
        !isStale &&
        observation?.members.some(
          (member) =>
            member.characterId ===
            withdrawal.participant?.character.characterId,
        )
          ? "inParty"
          : "applied"
      }
      onClick={() => {
        setWithdrawFailed(false);
        void withdrawal.withdraw()?.catch(() => setWithdrawFailed(true));
      }}
    />
  );

  const participationAction = (
    <div className="ll:flex ll:shrink-0 ll:items-center ll:gap-1">
      {withdrawal.isWithdrawing ? (
        <LoaderCircle size={16} aria-hidden />
      ) : (
        <Check
          size={16}
          aria-hidden
          className={justJoined ? "ll-icon-bump" : undefined}
        />
      )}
    </div>
  );

  return (
    <>
      {organizer ? (
        <ChatOwnGatheringOrganizerBar
          npcName={room.npc?.name}
          expiresAt={latest.expiresAt}
          counter=<GatheringPartyCounter {...counts} />
          inviteButton={participationButton}
          cancelPending={cancellation.isPending}
          onCancel={() => cancellation.mutate()}
        />
      ) : (
        <ChatGatheringCardView
          joined
          organizer={getRoomOrganizer(room)}
          organizerDiscordId={room.organizerDiscordId}
          organizerMapName={latest.organizerMapName}
          expiresAt={latest.expiresAt}
          guildIds={room.guildIds}
          counters=<GatheringPartyCounter {...counts} />
          details={{ ...room, action: participationAction }}
          control={participationButton}
        />
      )}
      {inviteFailed && (
        <p role="alert" className="ll:m-0 ll:text-amber-200">
          {t("gatherings.inviteFailed")}
        </p>
      )}
      {cancellation.isError && (
        <p role="alert" className="ll:m-0 ll:text-amber-200">
          {t("gatherings.cancelFailed")}
        </p>
      )}
      {withdrawFailed && (
        <p role="alert" className="ll:m-0 ll:text-amber-200">
          {t("gatherings.withdrawFailed")}
        </p>
      )}
    </>
  );
}
