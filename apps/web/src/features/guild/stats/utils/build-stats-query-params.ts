import type { KilledNpcType } from "@/constants/npc";
import { omitBy } from "es-toolkit";
import type {
  GetGuildKillStatsParams,
  GetGuildTopNpcsParams,
  GetMemberKillsParams,
  GetNpcKillersParams,
  GetLootStatsParams,
  GetLootStatsPeriod,
} from "@lootlog/client/main";

import type { KillStatsPeriod } from "@/features/kills/kill-stats-period";
import { parseKillStatsLevel } from "@/features/kills/parse-kill-stats-level";
import type { StatsSettings } from "../hooks/use-stats-settings";

export const DEFAULT_MEMBER_KILLS_LIMIT = 40;

export const GUILD_TOP_NPCS_LIST_LIMIT = 100;

export const NPC_KILLERS_LIMIT = 50;

const withDefinedEntries = <T extends Record<string, unknown>>(params: T) => {
  const definedParams = omitBy(params, (value) => value === undefined);

  if (Object.keys(definedParams).length === 0) {
    return undefined;
  }

  return definedParams;
};

export const buildGuildKillStatsParams = (
  settings: StatsSettings,
): GetGuildKillStatsParams | undefined =>
  withDefinedEntries({
    npcLevelMin: parseKillStatsLevel(settings.minLvl),
    npcLevelMax: parseKillStatsLevel(settings.maxLvl),
    world: settings.world ?? undefined,
    period: settings.period,
  });

export const buildGuildTopNpcsParams = (filters: {
  limit: number;
  npcType?: KilledNpcType;
  world?: string;
  search?: string;
  minLvl?: number;
  maxLvl?: number;
  period?: KillStatsPeriod;
}): GetGuildTopNpcsParams =>
  withDefinedEntries({
    limit: filters.limit,
    npcType: filters.npcType,
    world: filters.world || undefined,
    search: filters.search || undefined,
    npcLevelMin: filters.minLvl,
    npcLevelMax: filters.maxLvl,
    period: filters.period ?? "all",
  }) ?? {};

export const buildMemberKillsParams = (
  settings: StatsSettings,
  cursor?: string,
): GetMemberKillsParams =>
  withDefinedEntries({
    world: settings.world ?? undefined,
    npcTypes: settings.npcType === "ALL" ? undefined : [settings.npcType],
    search: settings.search || undefined,
    limit: DEFAULT_MEMBER_KILLS_LIMIT,
    cursor,
    npcLevelMin: parseKillStatsLevel(settings.minLvl),
    npcLevelMax: parseKillStatsLevel(settings.maxLvl),
    period: settings.period,
  }) ?? {};

export const buildNpcKillersParams = (
  settings: StatsSettings,
): GetNpcKillersParams =>
  withDefinedEntries({
    limit: NPC_KILLERS_LIMIT,
    world: settings.world ?? undefined,
    period: settings.period,
  }) ?? {};

export const buildLootStatsParams = (filters: {
  period: GetLootStatsPeriod;
  world: string | null;
  excludeColossus: boolean;
}): GetLootStatsParams | undefined =>
  withDefinedEntries({
    period: filters.period,
    world: filters.world ?? undefined,
    excludeColossus: filters.excludeColossus || undefined,
  });
