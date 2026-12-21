import { useTranslation } from "@/i18n/translation";
import { UserPlus, LoaderCircle } from "lucide-react";
import type { PartyGatheringSummary } from "@lootlog/schema/party-ready-room";
import { Button } from "@/components/ui/button";
import { ChatGatheringHeader } from "./chat-gathering-header";
import { GatheringPartyCounter } from "@/components/common/gathering-party-counter";
import { ChatGatheringDetails } from "./chat-gathering-details";
import { ChatGatheringOrganizerMeta } from "./chat-gathering-organizer-meta";
import { ReadyRoomMinutesLeft } from "@/components/common/ready-room-minutes-left";
import { getSummaryOrganizer } from "@/features/chat/party-gathering-organizer";

export function ChatGatheringListItem({
  gathering,
  hidden,
  pending,
  disabled,
  stale,
  onApply,
  onRestore,
}: {
  gathering: PartyGatheringSummary;
  hidden: boolean;
  pending: boolean;
  disabled: boolean;
  stale?: boolean;
  onApply: () => void;
  onRestore: () => void;
}) {
  const { t } = useTranslation("chat");

  return (
    <li className="ll:min-w-0 ll:border-x-0 ll:border-t-0 ll:border-b ll:border-separator-subtle ll:bg-gathering ll:p-2 ll:last:border-b-0">
      <div className="ll:flex ll:min-w-0 ll:items-center ll:gap-1">
        <div className="ll:flex ll:min-w-0 ll:flex-1">
          <ChatGatheringHeader organizer={getSummaryOrganizer(gathering)} />
        </div>
        <GatheringPartyCounter
          partyState={gathering.partyState}
          stale={stale}
        />
        <ReadyRoomMinutesLeft expiresAt={gathering.expiresAt} />
      </div>
      <ChatGatheringDetails {...gathering} />
      <ChatGatheringOrganizerMeta
        clanName={gathering.organizerClan?.name}
        mapName={gathering.organizerMapName}
        organizerDiscordId={gathering.organizerDiscordId}
        guildIds={gathering.guildIds}
      />
      <div className="ll:mt-1 ll:flex ll:items-center ll:justify-between ll:gap-2">
        {hidden ? (
          <Button
            size="xs"
            variant="ghost"
            className="ll:h-6 ll:border-0 ll:p-0 ll:text-[10px] ll:text-primary ll:underline ll:underline-offset-2"
            aria-label={t("gatherings.restoreNamed", {
              name:
                gathering.npc?.name ??
                gathering.description ??
                gathering.organizerName,
            })}
            onClick={onRestore}
          >
            {t("gatherings.showInChat")}
          </Button>
        ) : (
          <span className="ll:text-[10px] ll:leading-[15px] ll:text-muted-foreground">
            {t("gatherings.visibleInChat")}
          </span>
        )}
        <Button
          size="xs"
          variant="ghost"
          className="ll:h-6 ll:gap-1 ll:border ll:border-border ll:bg-accent ll:px-1.5 ll:text-[11px]"
          disabled={disabled || pending}
          onClick={onApply}
        >
          {pending ? (
            <LoaderCircle size={14} aria-hidden />
          ) : (
            <UserPlus size={14} aria-hidden />
          )}
          {t("gatherings.apply")}
        </Button>
      </div>
    </li>
  );
}
