import type { MemberSummary } from "#src/contracts/shared";

export interface EventAnalyticsRarityTotalsDto {
  unique: number;
  heroic: number;
  legendary: number;
}

export interface EventAnalyticsLeaderDto {
  member: MemberSummary;
  primaryValue: number;
  secondaryValue?: number | null;
}

export interface EventAnalyticsLeaderResultDto {
  winner: EventAnalyticsLeaderDto | null;
  candidateCount: number;
  tiedWinnerCount: number;
}

export type EventAnalyticsHeroCoverageDto = {
  heroNpcId: string;
  npcName: string;
  npcIcon: string | null;
  mapCount: number;
  totalKills: number;
  coveragePercentage: number;
};

export interface EventAnalyticsHeroDto {
  heroNpcId: string;
  npcId: number | null;
  npcName: string;
  npcIcon: string | null;
  mapCount: number;
  totalKills: number;
  totalPoints: number;
  coveragePercentage: number;
  rarityTotals: EventAnalyticsRarityTotalsDto;
  topHunter: EventAnalyticsLeaderResultDto;
}

export interface EventAnalyticsLootHeroDto {
  heroNpcId: string;
  npcName: string;
  npcIcon: string | null;
  totalLoots: number;
  rarityTotals: EventAnalyticsRarityTotalsDto;
}

interface EventAnalyticsEventDto {
  id: string;
  name: string;
  world: string;
  startsAt: string | null;
  endsAt: string | null;
  heroCount: number;
  mapCount: number;
  spawnCount: number;
}

interface EventAnalyticsOverviewDto {
  totalKills: number;
  participantCount: number;
  totalPoints: number;
  totalTrackedSeconds: number;
  totalAfkSeconds: number;
  coveragePercentage: number;
  avgMapsPerSpawnWindow: number;
  busiestHour: number | null;
  busiestHourKills: number;
  totalLoots: number;
  rarityTotals: EventAnalyticsRarityTotalsDto;
}

interface EventAnalyticsLeadersDto {
  topHunter: EventAnalyticsLeaderResultDto;
  topScorer: EventAnalyticsLeaderResultDto;
  longestDuty: EventAnalyticsLeaderResultDto;
  topAfk: EventAnalyticsLeaderResultDto;
  mostFlexible: EventAnalyticsLeaderResultDto;
  topEfficiency: EventAnalyticsLeaderResultDto;
}

export interface EventAnalyticsCoverageDto {
  totalWindowCount: number;
  totalWindowSeconds: number;
  totalCoverageSeconds: number;
  totalUncoveredSeconds: number;
  totalUnassignedSeconds: number;
  coveragePercentage: number;
  avgMapsPerSpawnWindow: number;
  bestHeroCoverage: EventAnalyticsHeroCoverageDto | null;
  roughestHeroCoverage: EventAnalyticsHeroCoverageDto | null;
}

interface EventAnalyticsLootDto {
  totalLoots: number;
  rarityTotals: EventAnalyticsRarityTotalsDto;
  heroBreakdown: EventAnalyticsLootHeroDto[];
}

export interface EventAnalyticsResponseDto {
  generatedAt: string;
  event: EventAnalyticsEventDto;
  overview: EventAnalyticsOverviewDto;
  leaders: EventAnalyticsLeadersDto;
  coverage: EventAnalyticsCoverageDto;
  heroes: EventAnalyticsHeroDto[];
  loot: EventAnalyticsLootDto;
}
