import type { EventAnalyticsResponse } from "#src/contracts/events/schemas";

export type EventAnalyticsResponseDto = EventAnalyticsResponse;

export type EventAnalyticsLeaderResultDto =
  EventAnalyticsResponse["leaders"]["topHunter"];

export type EventAnalyticsLeaderDto = NonNullable<
  EventAnalyticsLeaderResultDto["winner"]
>;

export type EventAnalyticsRarityTotalsDto =
  EventAnalyticsResponse["overview"]["rarityTotals"];

type EventAnalyticsCoverageDto = EventAnalyticsResponse["coverage"];

export type EventAnalyticsHeroCoverageDto = {
  -readonly [
    Key in keyof NonNullable<EventAnalyticsCoverageDto["bestHeroCoverage"]>
  ]: NonNullable<EventAnalyticsCoverageDto["bestHeroCoverage"]>[Key];
};

export type EventAnalyticsHeroDto = EventAnalyticsResponse["heroes"][number];

export type EventAnalyticsLootHeroDto =
  EventAnalyticsResponse["loot"]["heroBreakdown"][number];
