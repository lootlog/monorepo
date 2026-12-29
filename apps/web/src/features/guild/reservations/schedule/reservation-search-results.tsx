import { useTranslation } from "react-i18next";
import { upperFirst } from "es-toolkit";
import { ChevronRight } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { isSameDay } from "@/utils/date/calendar-days";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import type { ReservationRange } from "./types";
import type { UseQueryResult } from "@tanstack/react-query";

type ReservationSearchResultsProps = {
  durationMinutes: number | undefined;
  availability: Pick<
    UseQueryResult<unknown>,
    "isPaused" | "isFetching" | "isError" | "refetch"
  >;
  results: ReservationRange[];
  onSelect: (range: ReservationRange) => void;
};

export const ReservationSearchResults = ({
  durationMinutes,
  availability,
  results,
  onSelect,
}: ReservationSearchResultsProps) => {
  const { t } = useTranslation();

  return (
    <div aria-live="polite" className="space-y-2 text-sm">
      {durationMinutes === undefined ? (
        <p>{t("reservations.schedule.nearestFreeSlot.invalidSettings")}</p>
      ) : availability.isPaused ? (
        <p>{t("common.init.offline.description")}</p>
      ) : availability.isFetching ? (
        <p>{t("reservations.schedule.header.findingNearestSlot")}</p>
      ) : availability.isError ? (
        <>
          <p>{t("reservations.schedule.nearestFreeSlot.error")}</p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void availability.refetch()}
          >
            {t("reservations.schedule.nearestFreeSlot.retry")}
          </Button>
        </>
      ) : results.length === 0 ? (
        <p className="text-muted-foreground">
          {t("reservations.schedule.nearestFreeSlot.unavailable")}
        </p>
      ) : (
        <>
          <h3 className="border-t border-border pt-3 font-medium">
            {t("reservations.schedule.nearestFreeSlot.results")}
          </h3>
          {results.map((range) => (
            <Button
              key={range.startsAt.getTime()}
              type="button"
              variant="ghost"
              className="h-auto w-full justify-between py-2 text-left whitespace-normal"
              onClick={() => onSelect(range)}
            >
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span>
                  {upperFirst(
                    timestampToDate(range.startsAt, "weekdayDayMonthLong"),
                  )}
                </span>
                <span className="text-xs font-normal text-muted-foreground tabular-nums">
                  {timestampToDate(range.startsAt, "time")}–
                  {timestampToDate(range.endsAt, "time")}
                  {!isSameDay(range.startsAt, range.endsAt) &&
                    ` ${t("reservations.schedule.nearestFreeSlot.nextDay")}`}
                </span>
              </span>
              <ChevronRight aria-hidden="true" />
            </Button>
          ))}
        </>
      )}
    </div>
  );
};
