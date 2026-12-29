import { sum } from "es-toolkit";
import { calendarOffset } from "@/components/common/activity-heatmap/activity-calendar";

type KillDay = { date: string; kills: number | null; partial?: boolean };

export function summarizeWeeks(daily: readonly KillDay[]) {
  const today = daily[daily.length - 1];

  if (!today) return null;

  const todayIndex = daily.length - 1;
  const weekday = calendarOffset(today.date);
  const mondayIndex = todayIndex - weekday;

  const days = Array.from({ length: 7 }, (_, offset) => ({
    weekday: offset + 1,
    current:
      offset <= weekday ? (daily[mondayIndex + offset]?.kills ?? null) : null,
    previous: daily[mondayIndex - 7 + offset]?.kills ?? null,
  }));

  const total = (start: number) => {
    if (weekday === 0 || start < 0) return null;

    const completed = daily.slice(start, start + weekday);

    if (completed.some((day) => day.partial || day.kills === null)) return null;

    return sum(completed.map((day) => day.kills ?? 0));
  };

  return {
    days,
    isMonday: weekday === 0,
    currentKills: total(mondayIndex),
    previousKills: total(mondayIndex - 7),
  };
}
