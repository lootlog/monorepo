import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { invalidateReservationQueries } from "./invalidate-reservation-queries";
import { useState } from "react";
import { Bell, CalendarClock, MessageSquareText, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { useDeleteReservation } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { Dialog, DialogFooter } from "@lootlog/ui/components/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@lootlog/ui/components/drawer";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { MemberIdentity } from "@/components/common/member-identity";
import { ReservationOrganizationBadge } from "@/components/reservation-organization-badge";
import { useReservationOrganizationIcon } from "@/hooks/use-reservation-organization-icon";
import { getReservationErrorMessage } from "../get-reservation-error-message";
import type { NormalizedReservation } from "./normalize-reservation";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { isSameDay } from "@/utils/date/calendar-days";

type ReservationDetailsProps = {
  reservation: NormalizedReservation | null;
  guildId: string;
  spotId: string;
  onOpenChange: (open: boolean) => void;
};

function formatReservationRange(startsAt: Date, endsAt: Date) {
  if (isSameDay(startsAt, endsAt)) {
    return `${timestampToDate(startsAt, "weekdayDayMonthYearLong")} · ${timestampToDate(startsAt, "time")}–${timestampToDate(endsAt, "time")}`;
  }

  return `${timestampToDate(startsAt, "weekdayDayMonthYearLongTime")} – ${timestampToDate(endsAt, "weekdayDayMonthYearLongTime")}`;
}

export function ReservationDetails({
  reservation,
  guildId,
  spotId,
  onOpenChange,
}: ReservationDetailsProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();

  const [lastReservation, setLastReservation] =
    useState<NormalizedReservation | null>(reservation);

  const displayedReservation = reservation ?? lastReservation;

  const organizationIconUrl = useReservationOrganizationIcon(
    displayedReservation?.sourceOrganization ?? {
      calendarPath: "",
      iconUrl: null,
    },
  );

  const deleteMutation = useDeleteReservation({
    mutation: {
      onSuccess: async () => {
        await invalidateReservationQueries(queryClient, guildId, spotId);
        toast.success(t("reservations.details.cancelled"));
        onOpenChange(false);
      },
      onError: (error) => toast.error(getReservationErrorMessage(error, t)),
    },
  });

  if (reservation && reservation !== lastReservation) {
    setLastReservation(reservation);
  }

  if (!displayedReservation) {
    return isMobile ? (
      <Drawer open={false} onOpenChange={onOpenChange} />
    ) : (
      <Dialog open={false} onOpenChange={onOpenChange} />
    );
  }

  const title = t("reservations.details.title");

  const description = t("reservations.details.description", {
    spot: displayedReservation.spotName,
  });

  const { author } = displayedReservation;
  const authorMember = author.userId ? { userId: author.userId } : undefined;

  const authorFallback = {
    name: author.displayName,
    avatarUrl: author.avatarUrl,
  };

  const content = (
    <div className="space-y-4">
      <div className="flex min-w-0 items-center gap-3">
        <MemberIdentity
          member={authorMember}
          fallback={authorFallback}
          display="avatar"
          className="shrink-0"
          avatarClassName="size-10 border border-border"
        />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0">
            <MemberIdentity
              member={authorMember}
              fallback={authorFallback}
              display="name"
              nameClassName="font-semibold"
            />
          </div>
          <ReservationOrganizationBadge
            name={displayedReservation.sourceOrganization.name}
            iconUrl={organizationIconUrl}
            className="mt-1"
          />
        </div>
      </div>

      <dl className="divide-y border-t text-sm">
        <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 py-3">
          <CalendarClock className="mt-0.5 size-4 text-primary" />
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">
              {t("reservations.details.time")}
            </dt>
            <dd className="font-medium">
              {formatReservationRange(
                displayedReservation.startsAt,
                displayedReservation.endsAt,
              )}
            </dd>
          </div>
        </div>
        {displayedReservation.isMine && (
          <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 py-3">
            <Bell className="mt-0.5 size-4 text-primary" />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">
                {t("reservations.details.reminder")}
              </dt>
              <dd className="font-medium">
                {t(
                  `reservations.reminders.${displayedReservation.reminderMinutesBefore ?? "none"}`,
                )}
              </dd>
            </div>
          </div>
        )}
        {displayedReservation.comment && (
          <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 py-3">
            <MessageSquareText className="mt-0.5 size-4 text-primary" />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">
                {t("reservations.details.comment")}
              </dt>
              <dd className="break-words">{displayedReservation.comment}</dd>
            </div>
          </div>
        )}
      </dl>
    </div>
  );

  const footer = (
    <DialogFooter>
      <Button
        type="button"
        variant="ghost"
        disabled={deleteMutation.isPending}
        onClick={() => onOpenChange(false)}
      >
        {t("common.close")}
      </Button>
      {displayedReservation.canCancel && (
        <Button
          type="button"
          variant="destructive"
          loading={deleteMutation.isPending}
          icon=<Trash2 />
          onClick={() =>
            deleteMutation.mutate({
              pathParams: {
                guildId,
                reservationId: displayedReservation.id,
              },
            })
          }
        >
          {t(
            displayedReservation.isMine
              ? "reservations.details.cancel"
              : "reservations.details.remove",
          )}
        </Button>
      )}
    </DialogFooter>
  );

  if (isMobile) {
    return (
      <Drawer
        open={reservation !== null}
        onOpenChange={(open) => {
          if (!deleteMutation.isPending) onOpenChange(open);
        }}
      >
        <DrawerContent className="p-0">
          <DrawerHeader className="border-b text-left">
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="min-h-0 overflow-y-auto space-y-4 p-4">
            {content}
            {footer}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog
      open={reservation !== null}
      onOpenChange={(open) => {
        if (!deleteMutation.isPending) onOpenChange(open);
      }}
    >
      <ScrollableDialogContent>
        <IconDialogHeader
          icon={CalendarClock}
          title={title}
          description={description}
        />
        <div className="min-h-0 overflow-y-auto space-y-4 p-5">
          {content}
          {footer}
        </div>
      </ScrollableDialogContent>
    </Dialog>
  );
}
