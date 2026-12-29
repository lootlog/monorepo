import { KILLED_NPC_TYPES } from "@/constants/npc";
import { KILL_STATS_PERIODS } from "@/features/kills/kill-stats-period";
import {
  defineSearchParams,
  SearchParamBoolean,
  SearchParamInteger,
  SearchParamString,
  searchParamLiteral,
} from "@/lib/router/search-params";
import { GetLootStatsPeriod } from "@lootlog/client/main";

export const statsSearchParams = defineSearchParams(
  {
    minLvl: SearchParamString,
    maxLvl: SearchParamString,
    npcType: searchParamLiteral(KILLED_NPC_TYPES),
    period: searchParamLiteral(KILL_STATS_PERIODS),
    search: SearchParamString,
    page: SearchParamInteger,
    sort: searchParamLiteral(KILLED_NPC_TYPES),
    asc: SearchParamBoolean,
  },
  { minLvl: "", maxLvl: "", search: "" },
);

export type StatsSearch = ReturnType<typeof statsSearchParams.read>;

export const lootStatsSearchParams = defineSearchParams({
  period: searchParamLiteral(Object.values(GetLootStatsPeriod)),
  excludeColossus: SearchParamBoolean,
});
