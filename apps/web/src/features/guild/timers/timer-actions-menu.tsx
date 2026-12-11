import type { TimerResponseDto } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { History, MoreVertical, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useDeleteTimer, useResetTimer } from "./use-timer-mutations";

type TimerActionsMenuProps = {
  timer: TimerResponseDto;
  canReset: boolean;
  canDelete: boolean;
  onOpenHistory: (timer: TimerResponseDto) => void;
};

type ConfirmedAction = "reset" | "delete";

export const TimerActionsMenu = ({
  timer,
  canReset,
  canDelete,
  onOpenHistory,
}: TimerActionsMenuProps) => {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState<ConfirmedAction | null>(null);
  const { resetTimer, isPending: isResetting } = useResetTimer();
  const { deleteTimer, isPending: isDeleting } = useDeleteTimer();
  const name = timer.npc?.name ?? timer.timerKey;
  const label = t("timers.actions.open", { name });

  const closeConfirmation = (open: boolean) => {
    if (!open) setConfirming(null);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="pointer-events-auto relative shrink-0 text-muted-foreground"
              aria-label={label}
              title={label}
            >
              <MoreVertical className="size-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-52">
          {canReset && (
            <DropdownMenuItem onClick={() => setConfirming("reset")}>
              <RotateCcw className="size-4" />
              {t("timers.actions.reset")}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => onOpenHistory(timer)}>
            <History className="size-4" />
            {t("timers.actions.history")}
          </DropdownMenuItem>
          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setConfirming("delete")}
              >
                <Trash2 className="size-4" />
                {t("timers.actions.delete")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirming === "reset"}
        onOpenChange={closeConfirmation}
        variant="default"
        pending={isResetting}
        title={t("timers.actions.resetConfirmTitle", { name })}
        description={t("timers.actions.resetConfirmDescription")}
        confirmButtonLabel={t("timers.actions.resetConfirm")}
        cancelButtonLabel={t("common.cancel")}
        onConfirm={() => resetTimer(timer)}
      />
      <ConfirmDialog
        open={confirming === "delete"}
        onOpenChange={closeConfirmation}
        pending={isDeleting}
        title={t("timers.actions.deleteConfirmTitle", { name })}
        description={t("timers.actions.deleteConfirmDescription")}
        confirmButtonLabel={t("common.delete")}
        cancelButtonLabel={t("common.cancel")}
        onConfirm={() => deleteTimer(timer)}
      />
    </>
  );
};
