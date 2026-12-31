import { isSameDay } from "@/utils/date/calendar-days";
import type { ReservationRange } from "./types";

export function selectedSlotRange(
  anchor: Date,
  slotMinutes: number,
  current = anchor,
): ReservationRange {
  const startsAt = anchor < current ? anchor : current;
  const lastSlot = anchor < current ? current : anchor;

  return {
    startsAt,
    endsAt: new Date(lastSlot.getTime() + slotMinutes * 60_000),
  };
}

export const minutesOfDay = (date: Date) =>
  date.getHours() * 60 + date.getMinutes();

export function scheduleRange(start: Date, end: Date) {
  const startHour = minutesOfDay(start) / 60;
  const endHour = isSameDay(start, end) ? minutesOfDay(end) / 60 : 24;

  const durationHours =
    endHour > startHour
      ? endHour - startHour
      : (end.getTime() - start.getTime()) / 3_600_000;

  return { startHour, durationHours };
}
