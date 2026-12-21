import { isEventTemplate } from "../../utils/event-activity";
import {
  DETAIL_BAR_BUTTON,
  DETAIL_BAR_ICON_BUTTON,
} from "@/components/common/detail-bar-buttons";
import { Button } from "@lootlog/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { cn } from "cn";
import {
  Clock,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Star,
  Trash2,
} from "lucide-react";
import type { useEventHeader } from "../../use-event-header";
import { PINNED_STAR_CLASS } from "@/components/common/pinned-star";

type EventHeaderActionsProps = Pick<
  ReturnType<typeof useEventHeader>,
  | "t"
  | "eventId"
  | "isPinPending"
  | "eventIsPinned"
  | "pinActionLabel"
  | "isEventActive"
  | "togglePin"
  | "canManage"
  | "canScore"
  | "changeStatus"
  | "canDeleteEvent"
  | "navigateToEventEdit"
  | "openEventStatusDialog"
  | "setDeleteDialogOpen"
> & {
  event: NonNullable<ReturnType<typeof useEventHeader>["event"]>;
  isUpdatePending: boolean;
  isDeletePending: boolean;
};

const publishAction = (status: string | undefined) => {
  if (status === "ARCHIVED") return "events.restore";

  if (status === "DRAFT") return "events.publish";

  return "events.archive";
};

export const EventHeaderActions = ({
  t,
  event,
  eventId,

  isPinPending,
  eventIsPinned,
  pinActionLabel,
  isEventActive,
  togglePin,
  canManage,
  canScore,
  changeStatus,
  canDeleteEvent,
  navigateToEventEdit,
  openEventStatusDialog,
  setDeleteDialogOpen,
  isUpdatePending,
  isDeletePending,
}: EventHeaderActionsProps) => (
  <>
    <Button
      {...DETAIL_BAR_BUTTON}
      loading={isPinPending(event.id)}
      aria-pressed={eventIsPinned}
      data-active={eventIsPinned || undefined}
      disabled={
        !eventId || (!isEventActive && !eventIsPinned) || isPinPending(event.id)
      }
      title={pinActionLabel}
      onClick={() => togglePin(event)}
    >
      <Star className={cn("size-4", eventIsPinned && PINNED_STAR_CLASS)} />
      {t(eventIsPinned ? "events.unpinEvent" : "events.pinEvent")}
    </Button>
    {(canManage || canScore || canDeleteEvent) && (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              {...DETAIL_BAR_ICON_BUTTON}
              aria-label={t("events.header.manage")}
            >
              <MoreHorizontal className="size-4" />
              <span className="hidden @max-[36rem]/detail-bar:inline">
                {t("events.header.manageShort")}
              </span>
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-48">
          {(canManage || canScore) && (
            <DropdownMenuItem onClick={navigateToEventEdit}>
              <Pencil className="size-4" />
              {t("events.editButton")}
            </DropdownMenuItem>
          )}
          {canManage && (!event.status || event.status === "PUBLISHED") && (
            <DropdownMenuItem
              disabled={isUpdatePending}
              onClick={openEventStatusDialog}
            >
              {isEventActive ? (
                <Clock className="size-4" />
              ) : (
                <RotateCcw className="size-4" />
              )}
              {isEventActive ? t("events.end") : t("events.resume")}
            </DropdownMenuItem>
          )}
          {canManage && !isEventTemplate(event) && (
            <DropdownMenuItem
              disabled={isUpdatePending}
              onClick={() =>
                changeStatus(
                  event.status === "ARCHIVED" || event.status === "DRAFT"
                    ? "PUBLISHED"
                    : "ARCHIVED",
                )
              }
            >
              {t(publishAction(event.status))}
            </DropdownMenuItem>
          )}
          {canDeleteEvent && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={isDeletePending}
                onClick={() => setDeleteDialogOpen(true)}
              >
                <Trash2 className="size-4" />
                {t("events.delete")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    )}
  </>
);
