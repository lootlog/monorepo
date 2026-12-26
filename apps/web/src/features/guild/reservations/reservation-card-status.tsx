import { MemberIdentity } from "@/components/common/member-identity";
import { MetaItem } from "@/components/common/meta-item";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import type { ReservationSpotsResponseDtoItem } from "@lootlog/client/main";
import { cn } from "cn";
import { CalendarClock } from "lucide-react";
import { useTranslation } from "react-i18next";

type ReservationAuthor = NonNullable<
  ReservationSpotsResponseDtoItem["currentReservation"]
>["author"];

const authorIdentity = (author: ReservationAuthor) => ({
  member: author.userId ? { userId: author.userId } : undefined,
  fallback: { name: author.displayName, avatarUrl: author.avatarUrl },
});

const formatTime = (timestamp: string) => timestampToDate(timestamp, "time");

export function ReservationCardStatus({
  spot,
}: {
  spot: ReservationSpotsResponseDtoItem;
}) {
  const { t } = useTranslation();
  const { currentReservation, nextReservation } = spot;

  let statusTitle = t("reservations.card.freeNow");

  if (currentReservation) {
    statusTitle = t("reservations.card.occupiedUntil", {
      time: formatTime(currentReservation.endsAt),
    });
  } else if (spot.availableUntil) {
    statusTitle = t("reservations.card.freeUntil", {
      time: formatTime(spot.availableUntil),
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-5 tabular-nums">
        <span
          aria-hidden="true"
          className={cn(
            "size-2 shrink-0 rounded-full",
            currentReservation ? "bg-signal-alert" : "bg-signal-ready",
          )}
        />
        <span className="font-medium">{statusTitle}</span>
        {currentReservation && (
          <MemberIdentity
            {...authorIdentity(currentReservation.author)}
            display="name"
            className="relative z-[2]"
            nameClassName="leading-tight font-normal text-muted-foreground"
          />
        )}
      </p>
      {nextReservation && (
        <MetaItem
          icon={CalendarClock}
          label={t("reservations.card.next")}
          className="min-w-0 pl-0.5"
        >
          <span className="flex min-w-0 flex-wrap items-center gap-x-1 whitespace-normal">
            <MemberIdentity
              {...authorIdentity(nextReservation.author)}
              display="name"
              className="relative z-[2]"
              nameClassName="text-xs leading-tight font-normal"
            />
            <span className="tabular-nums">
              {timestampToDate(
                nextReservation.startsAt,
                "weekdayDayMonthShortTime",
              )}
            </span>
          </span>
        </MetaItem>
      )}
    </div>
  );
}
