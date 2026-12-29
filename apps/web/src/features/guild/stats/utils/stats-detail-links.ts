import type { KilledNpcType } from "@/constants/npc";
import type { LinkProps } from "@tanstack/react-router";
import type { StatsSettings } from "../hooks/use-stats-settings";

type DetailFilters = Pick<StatsSettings, "period" | "minLvl" | "maxLvl">;

export const memberStatsLink = (
  guildId: string,
  memberId: number,
  filters?: DetailFilters,
  npcType?: KilledNpcType,
): LinkProps => ({
  to: "/$guildId/stats/members/$memberId",
  params: { guildId, memberId: String(memberId) },
  search: {
    period: filters?.period === "all" ? undefined : filters?.period,
    minLvl: filters?.minLvl || undefined,
    maxLvl: filters?.maxLvl || undefined,
    npcType,
  },
});

export const npcStatsLink = (
  guildId: string,
  npcId: number,
  period?: StatsSettings["period"],
): LinkProps => ({
  to: "/$guildId/stats/npcs/$npcId",
  params: { guildId, npcId: String(npcId) },
  search: { period: period === "all" ? undefined : period },
});
