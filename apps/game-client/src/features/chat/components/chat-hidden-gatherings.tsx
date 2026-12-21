import { useState, type RefObject } from "react";
import { UsersRound, X } from "lucide-react";
import { useTranslation } from "@/i18n/translation";
import type { PartyGatheringSummary } from "@lootlog/schema/party-ready-room";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/ui/segmented-control";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ChatGatheringListItem } from "./chat-gathering-list-item";
import { EmptyState } from "@/components/empty-state";

export function ChatHiddenGatherings({
  gatherings,
  activeGatherings,
  onRestore,
  onApply,
  pending,
  disabled,
  stale,
  triggerRef,
}: {
  gatherings: PartyGatheringSummary[];
  activeGatherings: PartyGatheringSummary[];
  onRestore: (notificationId: string) => void;
  onApply: (gathering: PartyGatheringSummary) => void;
  pending: boolean;
  disabled: boolean;
  stale?: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useTranslation("chat");
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(gatherings.length > 0);
  const count = gatherings.length + activeGatherings.length;
  const label = t("gatherings.total", { count });
  const visible = hidden ? gatherings : activeGatherings;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) setHidden(gatherings.length > 0);
        setOpen(nextOpen);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="quiet"
          data-ll-draggable="false"
          size="xs"
          ref={triggerRef}
          type="button"
          aria-label={label}
          title={label}
          className="ll:gap-0.5 ll:px-0.5"
        >
          <UsersRound aria-hidden size={14} />
          <span className="ll:text-[10px] ll:tabular-nums">{count}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        aria-label={t("gatherings.listTitle")}
        className="ll:w-[240px] ll:max-w-[calc(100vw-32px)] ll:overflow-hidden ll:p-0"
      >
        <div className="ll:flex ll:items-center ll:justify-between ll:px-2 ll:py-1 ll:text-xs">
          <strong>{t("gatherings.listTitle")}</strong>
          <IconButton
            label={t("gatherings.closeList")}
            onClick={() => setOpen(false)}
          >
            <X aria-hidden />
          </IconButton>
        </div>
        <SegmentedControl
          value={hidden ? "hidden" : "active"}
          onValueChange={(next) => setHidden(next === "hidden")}
          aria-label={t("gatherings.listTitle")}
          className="ll:border-x-0 ll:border-y ll:border-separator"
        >
          <SegmentedControlItem value="active">
            {t("gatherings.activeTab", { count: activeGatherings.length })}
          </SegmentedControlItem>
          <SegmentedControlItem value="hidden">
            {t("gatherings.hiddenTab", { count: gatherings.length })}
          </SegmentedControlItem>
        </SegmentedControl>
        <ul className="ll:m-0 ll:max-h-48 ll:list-none ll:overflow-y-auto ll:p-0">
          {visible.map((gathering) => (
            <ChatGatheringListItem
              key={gathering.notificationId}
              gathering={gathering}
              hidden={hidden}
              pending={pending}
              disabled={disabled}
              stale={stale}
              onApply={() => {
                onApply(gathering);
                setOpen(false);
              }}
              onRestore={() => {
                setOpen(false);
                onRestore(gathering.notificationId);
              }}
            />
          ))}
        </ul>
        {visible.length === 0 && (
          <EmptyState description={t("gatherings.emptyList")} />
        )}
      </PopoverContent>
    </Popover>
  );
}
