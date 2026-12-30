import {
  NotificationScheduleIntervalType,
  type NotificationScheduleIntervalType as NotificationScheduleIntervalTypeValue,
} from "@lootlog/schema/notifications";
import {
  type LocalDate,
  addDays,
  getLocalDate,
  toUtcDateFromLocal,
} from "@lootlog/datetime";
import * as Schema from "effect/Schema";
import { ClockTime } from "#src/contracts/shared";

export const isValidTimeOfDay = Schema.is(ClockTime);

export const localWeekday = (date: LocalDate) =>
  new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();

const daysUntilWeekday = (date: LocalDate, weekday: number) =>
  (weekday - localWeekday(date) + 7) % 7;

export function isRecurringScheduleInterval(
  intervalType: NotificationScheduleIntervalTypeValue,
): boolean {
  return (
    intervalType === NotificationScheduleIntervalType.DAILY ||
    intervalType === NotificationScheduleIntervalType.WEEKLY
  );
}

function toUtcDateFromLocalTimeOfDay(
  localDate: LocalDate,
  timeOfDay: string,
  timeZone: string,
): Date {
  const hours = Number(timeOfDay.slice(0, 2));
  const minutes = Number(timeOfDay.slice(3));

  return toUtcDateFromLocal(localDate, hours, minutes, timeZone);
}

export function calculateFirstOccurrenceInTimeZone(params: {
  intervalType: NotificationScheduleIntervalTypeValue;
  timeOfDay: string;
  timeZone: string;
  weekday?: number | null;
  now?: Date;
}): Date {
  const now = params.now ?? new Date();
  const currentLocalDate = getLocalDate(now, params.timeZone);

  const weekday =
    params.intervalType === NotificationScheduleIntervalType.WEEKLY
      ? (params.weekday ?? null)
      : null;

  const candidateDate =
    weekday === null
      ? currentLocalDate
      : addDays(currentLocalDate, daysUntilWeekday(currentLocalDate, weekday));

  const candidate = toUtcDateFromLocalTimeOfDay(
    candidateDate,
    params.timeOfDay,
    params.timeZone,
  );

  if (candidate > now) return candidate;

  return toUtcDateFromLocalTimeOfDay(
    addDays(candidateDate, weekday === null ? 1 : 7),
    params.timeOfDay,
    params.timeZone,
  );
}

export function calculateNextOccurrenceInTimeZone(params: {
  currentScheduledAt: Date;
  intervalType: NotificationScheduleIntervalTypeValue;
  intervalValue: number | null;
  weekday: number | null;
  timeOfDay: string | null;
  timeZone: string;
}): Date | null {
  const {
    currentScheduledAt,
    intervalType,
    intervalValue,
    weekday,
    timeOfDay,
    timeZone,
  } = params;

  switch (intervalType) {
    case NotificationScheduleIntervalType.HOURLY: {
      if (!intervalValue || intervalValue < 1) {
        return null;
      }

      const next = new Date(currentScheduledAt);
      next.setUTCHours(next.getUTCHours() + intervalValue);

      return next;
    }

    case NotificationScheduleIntervalType.DAILY:
    case NotificationScheduleIntervalType.WEEKLY: {
      if (!isValidTimeOfDay(timeOfDay)) return null;
      const date = getLocalDate(currentScheduledAt, timeZone);
      let days = 1;

      if (intervalType === NotificationScheduleIntervalType.WEEKLY) {
        if (weekday === null) return null;
        days = daysUntilWeekday(date, weekday) || 7;
      }

      return toUtcDateFromLocalTimeOfDay(
        addDays(date, days),
        timeOfDay,
        timeZone,
      );
    }

    default:
      return null;
  }
}
