import type { ReservationSettings } from "@lootlog/domain/reservations";
import { addDays, startOfDay } from "@/utils/date/calendar-days";
import {
  ceilDateToReservationStep,
  floorDateToReservationStep,
  getReservationLatestStartDate,
} from "./reservation-settings";
import type { ReservationRange } from "./types";

export const startHours = {
  any: [0, 24],
  morning: [6, 12],
  afternoon: [12, 18],
  evening: [18, 24],
  night: [0, 6],
} as const;

export type ReservationPeriod = keyof typeof startHours;

type SearchWindowOptions = {
  now: Date;
  settings: ReservationSettings;
};

type SearchOptions = SearchWindowOptions & {
  intervals: Pick<ReservationRange, "startsAt" | "endsAt">[];
  durationMinutes: number;
  period: ReservationPeriod;
  weekdays: readonly number[];
};

export function getReservationDurationOptions(settings: ReservationSettings) {
  const step = settings.reservationTimeGranularityMinutes;
  const min = Math.ceil(settings.reservationMinDurationMinutes / step) * step;
  const max = Math.floor(settings.reservationMaxDurationMinutes / step) * step;

  return [...new Set([min, 60, 90, 120, 180, max])]
    .filter(
      (minutes) => minutes >= min && minutes <= max && minutes % step === 0,
    )
    .sort((a, b) => a - b);
}

const addMinutes = (date: Date, minutes: number) =>
  new Date(date.getTime() + minutes * 60_000);

function getSearchBounds({ now, settings }: SearchWindowOptions) {
  const from = ceilDateToReservationStep(now, settings);

  const latestStartsAt = floorDateToReservationStep(
    getReservationLatestStartDate(settings, now),
    settings,
  );

  return { from, latestStartsAt };
}

export function getNearestFreeReservationSearchWindow(
  options: SearchWindowOptions,
) {
  const { from, latestStartsAt } = getSearchBounds(options);

  return {
    from,
    to: addMinutes(
      latestStartsAt,
      options.settings.reservationMaxDurationMinutes,
    ),
  };
}

export function findFreeReservationRanges({
  intervals,
  now,
  settings,
  durationMinutes,
  period,
  weekdays,
}: SearchOptions): ReservationRange[] {
  if (!getReservationDurationOptions(settings).includes(durationMinutes))
    return [];

  const { from, latestStartsAt } = getSearchBounds({ now, settings });
  const [firstHour, endHour] = startHours[period];

  const sorted = intervals
    .slice()
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const ranges: ReservationRange[] = [];

  for (
    let day = startOfDay(from);
    day <= latestStartsAt && ranges.length < 3;
    day = addDays(day, 1)
  ) {
    if (weekdays.length && !weekdays.includes(day.getDay() || 7)) continue;

    const start = new Date(day).setHours(firstHour);
    const end = new Date(day).setHours(endHour);
    let startsAt = new Date(Math.max(start, from.getTime()));

    for (const interval of sorted) {
      if (interval.endsAt <= startsAt) continue;

      if (interval.startsAt >= addMinutes(startsAt, durationMinutes)) break;
      startsAt = ceilDateToReservationStep(interval.endsAt, settings);

      if (startsAt.getTime() >= end) break;
    }

    if (startsAt.getTime() < end && startsAt <= latestStartsAt) {
      ranges.push({ startsAt, endsAt: addMinutes(startsAt, durationMinutes) });
    }
  }

  return ranges;
}
