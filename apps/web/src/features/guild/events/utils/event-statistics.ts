import type {
  EventAnalytics,
  EventAnalyticsLeader,
  EventAnalyticsLeaderResult,
} from "@/lib/api/event-types";

type AnalyticsLeaderFact = {
  leader: EventAnalyticsLeader;
};

type AnalyticsQualityModel = {
  killSourceConsistent: boolean;
  coverageValid: boolean;
  leaders: {
    topHunter: AnalyticsLeaderFact | null;
    topScorer: AnalyticsLeaderFact | null;
    longestDuty: AnalyticsLeaderFact | null;
  };
  dominantHero: EventAnalytics["heroes"][number] | null;
};

const isFiniteNonNegative = (value: number): boolean =>
  Number.isFinite(value) && value >= 0;

const hasValidAssignmentWindow = (data: EventAnalytics) => {
  const windowStart = data.event.startsAt
    ? Date.parse(data.event.startsAt)
    : Number.NaN;

  const windowEnd = Date.parse(data.event.endsAt ?? data.generatedAt);

  return (
    Number.isFinite(windowStart) &&
    Number.isFinite(windowEnd) &&
    windowEnd >= windowStart
  );
};

const getDominantHero = (
  data: EventAnalytics,
  killSourceConsistent: boolean,
) => {
  const maximumHeroKills = Math.max(
    ...data.heroes.map((hero) => hero.totalKills),
    0,
  );

  const heroesWithMaximumKills = data.heroes.filter(
    (hero) => hero.totalKills === maximumHeroKills,
  );

  if (
    !killSourceConsistent ||
    data.heroes.length < 2 ||
    maximumHeroKills <= 0 ||
    heroesWithMaximumKills.length !== 1
  ) {
    return null;
  }

  return heroesWithMaximumKills[0] ?? null;
};

const validateLeader = ({
  candidateCount,
  winner,
}: EventAnalyticsLeaderResult): AnalyticsLeaderFact | null =>
  candidateCount >= 2 &&
  winner &&
  isFiniteNonNegative(winner.primaryValue) &&
  winner.primaryValue !== 0
    ? { leader: winner }
    : null;

export const buildAnalyticsQualityModel = (
  data: EventAnalytics,
): AnalyticsQualityModel => {
  const rankedKillTotal = data.heroes.reduce(
    (sum, hero) =>
      sum + (isFiniteNonNegative(hero.totalKills) ? hero.totalKills : 0),
    0,
  );

  const killSourceConsistent =
    isFiniteNonNegative(data.overview.totalKills) &&
    rankedKillTotal === data.overview.totalKills;

  const coverageValues = [
    data.coverage.totalWindowCount,
    data.coverage.totalWindowSeconds,
    data.coverage.totalCoverageSeconds,
    data.coverage.totalUncoveredSeconds,
    data.coverage.totalUnassignedSeconds,
    data.coverage.coveragePercentage,
  ];

  const coverageValid =
    coverageValues.every(isFiniteNonNegative) &&
    data.coverage.totalWindowCount > 0 &&
    data.coverage.totalWindowSeconds > 0 &&
    data.coverage.coveragePercentage <= 100;

  return {
    killSourceConsistent,
    coverageValid,
    leaders: {
      topHunter: killSourceConsistent
        ? validateLeader(data.leaders.topHunter)
        : null,
      topScorer: validateLeader(data.leaders.topScorer),
      longestDuty: hasValidAssignmentWindow(data)
        ? validateLeader(data.leaders.longestDuty)
        : null,
    },
    dominantHero: getDominantHero(data, killSourceConsistent),
  };
};
