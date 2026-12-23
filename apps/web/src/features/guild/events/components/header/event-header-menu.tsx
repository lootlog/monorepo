import { TOOLBAR_ICON_BUTTON } from "@/components/common/toolbar-button";
import { Button } from "@lootlog/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import {
  Archive,
  ArchiveRestore,
  Clock,
  BookOpen,
  Copy,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { useEventHeader } from "../../use-event-header";
import { isEventPublished, isEventTemplate } from "../../utils/event-activity";

export type EventHeaderMenuProps = Pick<
  ReturnType<typeof useEventHeader>,
  | "t"
  | "isEventActive"
  | "isEventEnded"
  | "canManage"
  | "canScore"
  | "changeStatus"
  | "saveAsTemplate"
  | "canDeleteEvent"
  | "navigateToEventEdit"
  | "navigateToRules"
  | "openEventStatusDialog"
  | "setDeleteDialogOpen"
> & {
  event: NonNullable<ReturnType<typeof useEventHeader>["event"]>;
  isUpdatePending: boolean;
  isDeletePending: boolean;
};

export const EventHeaderMenu = ({
  t,
  event,
  isEventActive,
  isEventEnded,
  canManage,
  canScore,
  changeStatus,
  saveAsTemplate,
  canDeleteEvent,
  navigateToEventEdit,
  navigateToRules,
  openEventStatusDialog,
  setDeleteDialogOpen,
  isUpdatePending,
  isDeletePending,
}: EventHeaderMenuProps) => {
  const published = isEventPublished(event.status);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            {...TOOLBAR_ICON_BUTTON}
            aria-label={t("events.header.manage")}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={navigateToRules}>
          <BookOpen className="size-4" />
          {t("events.tabs.rules")}
        </DropdownMenuItem>
        {(canManage || canScore) && (
          <DropdownMenuItem onClick={navigateToEventEdit}>
            <Pencil className="size-4" />
            {t("events.editButton")}
          </DropdownMenuItem>
        )}
        {canManage && (isEventActive || isEventEnded) && (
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
          <DropdownMenuItem onClick={saveAsTemplate}>
            <Copy className="size-4" />
            {t("events.saveAsTemplate")}
          </DropdownMenuItem>
        )}
        {canManage && event.status !== "DRAFT" && (
          <DropdownMenuItem
            disabled={isUpdatePending}
            onClick={() => changeStatus(published ? "ARCHIVED" : "PUBLISHED")}
          >
            {published ? (
              <Archive className="size-4" />
            ) : (
              <ArchiveRestore className="size-4" />
            )}
            {t(published ? "events.archive" : "events.restore")}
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
  );
};
