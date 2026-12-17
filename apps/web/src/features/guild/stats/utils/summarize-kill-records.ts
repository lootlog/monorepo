import type {
  GuildKillStatsResponseDtoHourlyWeekdayItem,
  GuildKillStatsResponseDtoTimelinePointsItem,
} from "@lootlog/client/main";
import { maxBy } from "es-toolkit";

export function summarizeKillRecords(
  points: GuildKillStatsResponseDtoTimelinePointsItem[],
  cells: GuildKillStatsResponseDtoHourlyWeekdayItem[],
) {
  const best = maxBy(points, (point) => point.kills);
  const peak = maxBy(cells, (cell) => cell.kills);

  if (!best || best.kills === 0 || !peak) return null;

  let streak = 0;
  let longestStreak = 0;

  for (const point of points) {
    streak = point.kills > 0 ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
  }

  return { best, longestStreak, peak };
}
