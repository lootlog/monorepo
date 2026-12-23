export type RankingMetric = "totalPoints" | "totalKills" | "totalTimeSeconds";

type MetricValues = { totalPoints: number } & Partial<
  Record<RankingMetric, number>
>;

export function placeRankings<Ranking extends MetricValues>(
  rankings: Ranking[],
  metric: RankingMetric = "totalPoints",
) {
  const valueOf = (ranking: Ranking) => ranking[metric] ?? 0;

  const sorted = [...rankings].sort(
    (left, right) =>
      valueOf(right) - valueOf(left) || right.totalPoints - left.totalPoints,
  );

  return sorted.map((ranking) => ({
    ranking,
    place: sorted.findIndex((other) => valueOf(other) === valueOf(ranking)) + 1,
  }));
}

export const getRankingSelection = <
  Hero extends { npcName: string },
  Ranking extends { heroNpcName: string },
>(
  heroes: Hero[],
  rankings: Ranking[],
  selectedHeroName: string | null,
) => {
  const heroNamesWithRankings = new Set(
    rankings.map((ranking) => ranking.heroNpcName),
  );

  const defaultHeroName =
    heroes.find((hero) => heroNamesWithRankings.has(hero.npcName))?.npcName ??
    heroes[0]?.npcName ??
    null;

  const effectiveSelectedHeroName =
    selectedHeroName && heroes.some((hero) => hero.npcName === selectedHeroName)
      ? selectedHeroName
      : defaultHeroName;

  return {
    effectiveSelectedHeroName,
    filteredRankings: effectiveSelectedHeroName
      ? rankings.filter(
          (ranking) => ranking.heroNpcName === effectiveSelectedHeroName,
        )
      : rankings,
  };
};

export const getRankingLeaders = <
  Ranking extends { totalPoints: number; memberId: number },
>(
  rankings: Ranking[],
  limit: number,
  currentMemberId: number | undefined,
) => {
  const placed = placeRankings(rankings);

  return {
    leaders: placed.slice(0, limit),
    own: placed
      .slice(limit)
      .find(({ ranking }) => ranking.memberId === currentMemberId),
  };
};
