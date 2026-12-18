import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { useTranslation } from "react-i18next";
import { minBy, upperFirst } from "es-toolkit";
import { ChevronRight, WandSparkles } from "lucide-react";
import { useListSpotReservations } from "@lootlog/client/main";
import type { ReservationSettings } from "@lootlog/domain/reservations";
import { Button } from "@lootlog/ui/components/button";
import { Dialog } from "@lootlog/ui/components/dialog";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { isSameDay } from "@/utils/date/calendar-days";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import {
  findFreeReservationRanges,
  getNearestFreeReservationSearchWindow,
  getReservationDurationOptions,
  startHours,
} from "./find-nearest-free-reservation-range";
import { normalizeReservation } from "./normalize-reservation";
import { ReservationWeekdayFilter } from "./reservation-weekday-filter";
import type { ReservationRange } from "./types";
import {
  periods,
  useReservationSearchFilters,
} from "./use-reservation-search-filters";

type ReservationSearchDialogProps = {
  storageKey: string | undefined;
  guildId: string;
  spotId: string;
  spotName: string;
  settings: ReservationSettings;
  onClose: () => void;
  onSelect: (range: ReservationRange) => void;
};

export function ReservationSearchDialog({
  storageKey,
  guildId,
  spotId,
  spotName,
  settings,
  onClose,
  onSelect,
}: ReservationSearchDialogProps) {
  const { t } = useTranslation();
  const now = new Date(useMinuteTimestamp());
  const { filters, update, reset } = useReservationSearchFilters(storageKey);
  const { weekdays, period, durationMinutes: requestedDuration } = filters;
  const durations = getReservationDurationOptions(settings);

  const durationMinutes = minBy(durations, (minutes) =>
    Math.abs(minutes - requestedDuration),
  );

  const { from, to } = getNearestFreeReservationSearchWindow({ now, settings });

  const availability = useListSpotReservations(
    { guildId, spotId },
    { from: from.toISOString(), to: to.toISOString() },
    {
      query: {
        retry: false,
        staleTime: 0,
        enabled: durationMinutes !== undefined,
      },
    },
  );

  const results =
    durationMinutes === undefined || !availability.data
      ? []
      : findFreeReservationRanges({
          intervals: availability.data.items
            .filter(({ sourceOrganization }) => sourceOrganization.isCurrent)
            .map(normalizeReservation),
          now,
          settings,
          durationMinutes,
          period,
          weekdays,
        });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <ScrollableDialogContent width="lg">
        <IconDialogHeader
          icon={WandSparkles}
          title={t("reservations.schedule.header.findNearestSlot")}
          description={spotName}
        />
        <div className="min-h-0 space-y-4 overflow-y-auto p-4 sm:p-5">
          <fieldset className="min-w-0">
            <legend className="mb-2 w-full text-sm font-medium">
              <span className="flex items-center justify-between">
                {t("reservations.schedule.nearestFreeSlot.duration")}
                <Button type="button" size="xs" variant="ghost" onClick={reset}>
                  {t("reservations.schedule.nearestFreeSlot.reset")}
                </Button>
              </span>
            </legend>
            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
              {durations.map((minutes) => (
                <Button
                  key={minutes}
                  type="button"
                  size="sm"
                  variant={minutes === durationMinutes ? "default" : "outline"}
                  aria-pressed={minutes === durationMinutes}
                  onClick={() => update({ durationMinutes: minutes })}
                >
                  {minutes % 60 === 0
                    ? t("reservations.schedule.nearestFreeSlot.hours", {
                        hours: minutes / 60,
                      })
                    : t("reservations.schedule.infoDialog.values.minutes", {
                        minutes,
                      })}
                </Button>
              ))}
            </div>
          </fieldset>
          <ReservationWeekdayFilter
            value={weekdays}
            onChange={(days) => update({ weekdays: days })}
          />
          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-medium">
              {t("reservations.schedule.nearestFreeSlot.period")}
            </legend>
            <div className="grid grid-cols-2 gap-1.5">
              {periods.map((option) => (
                <Button
                  key={option}
                  className={
                    option === "any"
                      ? "col-span-2"
                      : "h-auto flex-col gap-0.5 py-1.5 sm:flex-row sm:gap-1.5"
                  }
                  type="button"
                  size="sm"
                  variant={option === period ? "default" : "outline"}
                  aria-pressed={option === period}
                  onClick={() => update({ period: option })}
                >
                  {t(`reservations.schedule.nearestFreeSlot.${option}`)}
                  {option !== "any" && (
                    <span className="text-xs font-normal tabular-nums">
                      {t("reservations.schedule.nearestFreeSlot.timeRange", {
                        from: startHours[option][0],
                        to: startHours[option][1],
                      })}
                    </span>
                  )}
                </Button>
              ))}
            </div>
          </fieldset>
          <div aria-live="polite" className="space-y-2 text-sm">
            {durationMinutes === undefined ? (
              <p>
                {t("reservations.schedule.nearestFreeSlot.invalidSettings")}
              </p>
            ) : availability.isPaused ? (
              <p>{t("common.init.offline.description")}</p>
            ) : availability.isFetching ? (
              <p>{t("reservations.schedule.header.findingNearestSlot")}</p>
            ) : availability.isError ? (
              <>
                <p>{t("reservations.schedule.nearestFreeSlot.error")}</p>
                <Button
                  variant="outline"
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
                <h3 className="font-medium">
                  {t("reservations.schedule.nearestFreeSlot.results")}
                </h3>
                {results.map((range) => (
                  <Button
                    key={range.startsAt.getTime()}
                    type="button"
                    variant="outline"
                    className="h-auto w-full justify-between py-2 text-left whitespace-normal"
                    onClick={() => onSelect(range)}
                  >
                    <span className="flex flex-col gap-0.5">
                      <span>
                        {upperFirst(
                          timestampToDate(
                            range.startsAt,
                            "weekdayDayMonthLong",
                          ),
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
        </div>
      </ScrollableDialogContent>
    </Dialog>
  );
}
