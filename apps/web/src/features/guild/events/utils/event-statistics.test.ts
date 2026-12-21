import { describe, expect, it } from "vitest";
import type { EventAnalytics } from "@/lib/api/event-types";

import { buildAnalyticsQualityModel } from "./event-statistics";

const leaderResult = (
  name: string,
  primaryValue: number,
  candidateCount = 2,
) => ({
  winner: {
    member: { id: 1, name, avatar: null, userId: "user-1" },
    primaryValue,
    secondaryValue: null,
  },
  candidateCount,
  tiedWinnerCount: 1,
});

const createAnalytics = (): EventAnalytics => ({
  generatedAt: "2026-07-31T12:00:00.000Z",
  event: {
    id: "event-1",
    name: "Wakacje",
    world: "fobos",
    startsAt: "2026-07-31T08:00:00.000Z",
    endsAt: "2026-07-31T11:00:00.000Z",
    heroCount: 2,
    mapCount: 4,
    spawnCount: 4,
  },
  overview: {
    totalKills: 4,
    participantCount: 3,
    totalPoints: 18,
    totalTrackedSeconds: 7200,
    totalAfkSeconds: 0,
    coveragePercentage: 75,
    avgMapsPerSpawnWindow: 2,
    busiestHour: 9,
    busiestHourKills: 3,
    totalLoots: 2,
    rarityTotals: { unique: 1, heroic: 1, legendary: 1 },
  },
  leaders: {
    topHunter: leaderResult("Ada", 3),
    topScorer: leaderResult("Ada", 12),
    longestDuty: leaderResult("Bartek", 3600),
    topAfk: leaderResult("Celina", 30),
    mostFlexible: leaderResult("Bartek", 2),
    topEfficiency: leaderResult("Ada", 4),
  },
  coverage: {
    totalWindowCount: 2,
    totalWindowSeconds: 7200,
    totalCoverageSeconds: 5400,
    totalUncoveredSeconds: 1200,
    totalUnassignedSeconds: 600,
    coveragePercentage: 75,
    avgMapsPerSpawnWindow: 2,
    bestHeroCoverage: null,
    roughestHeroCoverage: null,
  },
  heroes: [
    {
      heroNpcId: "hero-1",
      npcId: 1,
      npcName: "Maddok",
      npcIcon: null,
      mapCount: 2,
      totalKills: 3,
      totalPoints: 12,
      coveragePercentage: 80,
      rarityTotals: { unique: 1, heroic: 1, legendary: 0 },
      topHunter: leaderResult("Ada", 2),
    },
    {
      heroNpcId: "hero-2",
      npcId: 2,
      npcName: "Zorin",
      npcIcon: null,
      mapCount: 2,
      totalKills: 1,
      totalPoints: 6,
      coveragePercentage: 70,
      rarityTotals: { unique: 0, heroic: 0, legendary: 1 },
      topHunter: leaderResult("Bartek", 1),
    },
  ],
  loot: {
    totalLoots: 2,
    rarityTotals: { unique: 1, heroic: 1, legendary: 1 },
    heroBreakdown: [],
  },
});

describe("event statistics", () => {
  it("suppresses kill-derived superlatives when sources disagree", () => {
    const analytics = createAnalytics();
    analytics.overview.totalKills = 25;
    const quality = buildAnalyticsQualityModel(analytics);

    expect(quality.killSourceConsistent).toBe(false);
    expect(quality.leaders.topHunter).toBeNull();
    expect(quality.dominantHero).toBeNull();
  });
  it("suppresses tied leaders", () => {
    const analytics = createAnalytics();
    analytics.leaders.topScorer = {
      winner: null,
      candidateCount: 3,
      tiedWinnerCount: 2,
    };
    const quality = buildAnalyticsQualityModel(analytics);

    expect(quality.leaders.topScorer).toBeNull();
    expect(quality.omissions).toContainEqual({
      factId: "top-scorer",
      reason: "tied-winner",
    });
  });
});
