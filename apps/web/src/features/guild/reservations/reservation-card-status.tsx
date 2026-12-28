import { CalendarClock } from "lucide-react";
import { MemberIdentity } from "@/components/common/member-identity";
import { WORKSPACE_LIST_META_CLASS } from "@lootlog/ui/lib/list-tile";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import type { ReservationSpotsResponseDtoItem } from "@lootlog/client/main";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

type ReservationAuthor = NonNullable<
  ReservationSpotsResponseDtoItem["currentReservation"]
>["author"];

const authorIdentity = (author: ReservationAuthor) => ({
  member: author.userId ? { userId: author.userId } : undefined,
  fallback: { name: author.displayName, avatarUrl: author.avatarUrl },
  display: "name" as const,
  className: "relative z-[2]",
  nameClassName:
    "text-xs leading-5 font-normal whitespace-normal wrap-anywhere",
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
    <div className={cn("contents tabular-nums", WORKSPACE_LIST_META_CLASS)}>
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 pl-5">
        <span className="-ml-5 inline-flex items-center gap-1.5 font-medium text-foreground">
          <span
            aria-hidden
            className={cn(
              "mx-1 size-1.5 shrink-0 rounded-full",
              currentReservation ? "bg-signal-alert" : "bg-signal-ready",
            )}
          />
          {statusTitle}
        </span>
        {currentReservation && (
          <MemberIdentity {...authorIdentity(currentReservation.author)} />
        )}
      </p>
      {nextReservation && (
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 pl-5">
          <span className="-ml-5 inline-flex items-center gap-1.5">
            <CalendarClock className="size-3.5 shrink-0" aria-hidden />
            <span className="lg:max-xl:sr-only">
              {t("reservations.card.next")}
            </span>
            <time
              className="whitespace-nowrap"
              dateTime={nextReservation.startsAt}
            >
              {timestampToDate(nextReservation.startsAt, "dayMonthTime")}
            </time>
          </span>
          <MemberIdentity {...authorIdentity(nextReservation.author)} />
        </p>
      )}
    </div>
  );
}
