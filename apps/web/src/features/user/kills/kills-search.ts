import { Schema } from "effect";
import { KILLED_NPC_TYPES } from "@/constants/npc";
import { KILL_STATS_PERIODS } from "@/features/kills/kill-stats-period";
import {
  defineSearchParams,
  SearchParamString,
  searchParamList,
  searchParamLiteral,
} from "@/lib/router/search-params";

export const killsSearchParams = defineSearchParams(
  {
    world: SearchParamString,
    npcType: searchParamList(Schema.Literals(KILLED_NPC_TYPES)),
    search: SearchParamString,
    minLvl: SearchParamString,
    maxLvl: SearchParamString,
    period: searchParamLiteral(KILL_STATS_PERIODS),
  },
  { search: "", minLvl: "", maxLvl: "", period: "all" },
);
