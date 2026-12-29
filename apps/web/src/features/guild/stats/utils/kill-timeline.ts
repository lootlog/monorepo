import type { GuildKillStatsResponseDtoTimeline } from "@lootlog/client/main";
import type { KilledNpcType } from "@/constants/npc";
import { maxBy, sum } from "es-toolkit";

export function killTimeline(
  timeline: GuildKillStatsResponseDtoTimeline | undefined,
  npcType: KilledNpcType | undefined,
  total: number,
) {
  const points =
    timeline?.points.map(({ date, kills, killsByType }) => ({
      date,
      kills: npcType && killsByType ? (killsByType[npcType] ?? 0) : kills,
    })) ?? [];

  const peak = maxBy(points, (point) => point.kills)?.kills ?? 0;

  const dates = peak
    ? points.filter((point) => point.kills === peak).map((point) => point.date)
    : [];

  const untimed = npcType
    ? Math.max(0, total - sum(points.map((point) => point.kills)))
    : (timeline?.untimedKills ?? 0);

  return { points, peak, dates, untimed };
}
