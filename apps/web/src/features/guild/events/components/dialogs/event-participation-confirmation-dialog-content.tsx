import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { NpcTile } from "@/components/tiles/npc-tile";
import { Button } from "@lootlog/ui/components/button";
import { Dialog } from "@lootlog/ui/components/dialog";

import { Spinner } from "@lootlog/ui/components/spinner";
import { AlertTriangle, Clock, ShieldCheck } from "lucide-react";
import { getRelativeTime } from "@/utils/date/get-relative-time";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { useParticipationConfirmation } from "./use-participation-confirmation";

interface EventParticipationConfirmationDialogProps {
  guildId?: string;
  eventId?: string;
}

export const EventParticipationConfirmationDialogContent = ({
  guildId,
  eventId,
}: Required<EventParticipationConfirmationDialogProps>) => {
  const {
    open,
    handleOpenChange,
    t,
    isLoading,
    sortedItems,
    isConfirmingAll,
    confirmingKillIds,
    confirmParticipation,
    handleConfirm,
    handleConfirmAll,
    sortedExpiredItems,
  } = useParticipationConfirmation({ guildId, eventId });

  if (!open) {
    return null;
  }

  const confirmationPending =
    isConfirmingAll ||
    confirmingKillIds.size > 0 ||
    confirmParticipation.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen, eventDetails) => {
        if (!nextOpen && eventDetails.reason === "outside-press") {
          eventDetails.cancel();

          return;
        }

        handleOpenChange(nextOpen);
      }}
    >
      <ScrollableDialogContent width="xl">
        <IconDialogHeader
          icon={ShieldCheck}
          title={t("events.confirmation.title")}
          description={t("events.confirmation.description")}
        />

        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Spinner className="size-4" />
          </div>
        ) : (
          <div className="min-h-0 overflow-y-auto p-5">
            {sortedItems.length > 0 && (
              <div className="space-y-2">
                {sortedItems.map((item) => {
                  const deadline = new Date(item.confirmationDeadlineAt);

                  const remaining = getRelativeTime(deadline);

                  return (
                    <div
                      key={item.killId}
                      className="border-b border-border/70 px-3 py-2.5 last:border-b-0"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2 min-w-0">
                          {item.heroNpc.npcIcon ? (
                            <NpcTile
                              npc={{
                                name: item.heroNpc.npcName,
                                icon: item.heroNpc.npcIcon,
                              }}
                            />
                          ) : null}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">
                              {item.heroNpc.npcName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {timestampToDate(item.killedAt)}
                            </p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="size-3" />
                              {t("events.confirmation.deadline")}:{" "}
                              {timestampToDate(deadline)} ({remaining})
                            </p>
                          </div>
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          disabled={confirmationPending}
                          loading={confirmingKillIds.has(item.killId)}
                          onClick={() => handleConfirm(item.killId)}
                        >
                          {t("events.confirmation.confirm")}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {sortedExpiredItems.length > 0 && (
              <div className={sortedItems.length > 0 ? "mt-4" : undefined}>
                <div className="mb-2 flex items-center gap-2 text-signal-timer">
                  <AlertTriangle className="size-4" />
                  <p className="text-sm font-semibold">
                    {t("events.confirmation.expiredTitle")}
                  </p>
                </div>
                <p className="mb-2 text-xs text-muted-foreground">
                  {t("events.confirmation.expiredDescription")}
                </p>

                <div className="space-y-2">
                  {sortedExpiredItems.map((item) => {
                    const deadline = new Date(item.confirmationDeadlineAt);

                    return (
                      <div
                        key={item.killId}
                        className="rounded-lg border border-signal-timer/30 bg-signal-timer/5 px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {item.heroNpc.npcIcon ? (
                            <NpcTile
                              npc={{
                                name: item.heroNpc.npcName,
                                icon: item.heroNpc.npcIcon,
                              }}
                            />
                          ) : null}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">
                              {item.heroNpc.npcName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {timestampToDate(item.killedAt)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {t("events.confirmation.deadline")}:{" "}
                              {timestampToDate(deadline)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
        {!isLoading && sortedItems.length > 0 && (
          <div className="flex shrink-0 justify-end border-t bg-muted/30 px-5 py-3">
            <Button
              type="button"
              variant="outline"
              loading={isConfirmingAll}
              onClick={handleConfirmAll}
              disabled={confirmationPending}
            >
              {t("events.confirmation.confirmAll")}
            </Button>
          </div>
        )}
      </ScrollableDialogContent>
    </Dialog>
  );
};
