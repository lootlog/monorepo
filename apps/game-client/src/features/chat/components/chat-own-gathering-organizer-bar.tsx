import { Ban, Settings2, TimerReset } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "@/i18n/translation";
import { ReadyRoomMinutesLeft } from "@/components/common/ready-room-minutes-left";
import { useReadyRoomMinutesLeft } from "@/components/common/use-ready-room-minutes-left";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { useExtendPartyGathering } from "@/features/party-finder/hooks/use-extend-party-gathering";
import { useWindowsStore } from "@/store/windows.store";
import { ChatGatheringMenu } from "./chat-gathering-menu";

const EXTEND_OFFER_MINUTES = 2;

type ChatOwnGatheringOrganizerBarProps = {
  npcName: string | undefined;
  expiresAt: string;
  counter: ReactNode;
  inviteButton: ReactNode;
  cancelPending: boolean;
  onCancel: () => void;
};

export function ChatOwnGatheringOrganizerBar({
  npcName,
  expiresAt,
  counter,
  inviteButton,
  cancelPending,
  onCancel,
}: ChatOwnGatheringOrganizerBarProps) {
  const { t } = useTranslation("chat");
  const openAndFocus = useWindowsStore((state) => state.openAndFocus);
  const extension = useExtendPartyGathering();
  const minutesLeft = useReadyRoomMinutesLeft(expiresAt);

  const cancelLabel = t(
    cancelPending ? "gatherings.cancelling" : "gatherings.cancel",
  );

  return (
    <div className="ll:flex ll:min-w-0 ll:items-center ll:gap-1.5">
      <div className="ll:flex ll:min-w-0 ll:flex-1 ll:items-center ll:gap-1.5">
        <span
          className="ll:min-w-0 ll:truncate ll:text-xs ll:font-semibold"
          title={npcName}
        >
          {npcName ?? t("gatherings.ownTitle")}
        </span>
        {counter}
        <ReadyRoomMinutesLeft expiresAt={expiresAt} />
      </div>
      {minutesLeft <= EXTEND_OFFER_MINUTES ? (
        <IconButton
          label={t("gatherings.extendLabel")}
          disabled={extension.isPending}
          onClick={() => extension.mutate()}
        >
          <TimerReset aria-hidden className="ll:text-amber-200" />
        </IconButton>
      ) : null}
      {inviteButton}
      <ChatGatheringMenu side="top">
        <Button
          size="xs"
          variant="menu"
          className="ll:w-full"
          onClick={() => openAndFocus("party-finder")}
        >
          <Settings2 aria-hidden />
          {t("gatherings.manage")}
        </Button>
        <Button
          size="xs"
          variant="menu"
          className="ll:w-full"
          title={t("gatherings.extendLabel")}
          disabled={extension.isPending}
          onClick={() => extension.mutate()}
        >
          <TimerReset aria-hidden />
          {t("gatherings.extend")}
        </Button>
        <Button
          size="xs"
          variant="menu-destructive"
          className="ll:w-full"
          aria-label={cancelLabel}
          aria-busy={cancelPending}
          disabled={cancelPending}
          onClick={onCancel}
        >
          <Ban aria-hidden />
          {cancelLabel}
        </Button>
      </ChatGatheringMenu>
    </div>
  );
}
