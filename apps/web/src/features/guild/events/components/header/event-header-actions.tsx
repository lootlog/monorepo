import { isEventTemplate } from "../../utils/event-activity";
import { TOOLBAR_BUTTON } from "@/components/common/toolbar-button";
import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";
import { Star } from "lucide-react";
import type { useEventHeader } from "../../use-event-header";
import { PINNED_STAR_CLASS } from "@/components/common/pinned-star";
import {
  EventHeaderMenu,
  type EventHeaderMenuProps,
} from "./event-header-menu";

type EventHeaderActionsProps = EventHeaderMenuProps &
  Pick<
    ReturnType<typeof useEventHeader>,
    | "eventId"
    | "isPinPending"
    | "eventIsPinned"
    | "pinActionLabel"
    | "togglePin"
  >;

export const EventHeaderActions = ({
  eventId,
  isPinPending,
  eventIsPinned,
  pinActionLabel,
  togglePin,
  ...menu
}: EventHeaderActionsProps) => {
  const { t, event, canManage, changeStatus, isUpdatePending } = menu;

  return (
    <>
      {canManage && event.status === "DRAFT" && !isEventTemplate(event) && (
        <Button
          size={TOOLBAR_BUTTON.size}
          loading={isUpdatePending}
          disabled={isUpdatePending}
          onClick={() => changeStatus("PUBLISHED")}
        >
          {t("events.publish")}
        </Button>
      )}
      {pinActionLabel && (
        <Button
          {...TOOLBAR_BUTTON}
          loading={isPinPending(event.id)}
          aria-pressed={eventIsPinned}
          data-active={eventIsPinned || undefined}
          disabled={!eventId || isPinPending(event.id)}
          title={pinActionLabel}
          aria-label={pinActionLabel}
          onClick={() => togglePin(event)}
        >
          <Star className={cn("size-4", eventIsPinned && PINNED_STAR_CLASS)} />
          <span className="@max-[36rem]/detail-bar:hidden">
            {pinActionLabel}
          </span>
        </Button>
      )}
      {(canManage || menu.canScore || menu.canDeleteEvent) && (
        <EventHeaderMenu {...menu} />
      )}
    </>
  );
};
