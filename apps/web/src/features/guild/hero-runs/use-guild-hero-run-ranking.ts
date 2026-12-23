import { useQueries } from "@tanstack/react-query";
import {
  getGetHeroRunRankingQueryOptions,
  type GetHeroRunRankingWeek,
  type HeroRunRankingResponseDto,
} from "@lootlog/client/main";
import { combineWorldQueries } from "@/hooks/api/combine-world-queries";
import { useGuildWorldScope } from "@/hooks/context/use-guild-world-scope";

type RankingEntry = HeroRunRankingResponseDto["entries"][number];

const mergeEntries = (rankings: readonly HeroRunRankingResponseDto[]) => {
  const byMember = new Map<number, RankingEntry>();

  for (const entry of rankings.flatMap(({ entries }) => entries)) {
    const counted = byMember.get(entry.member.memberId);

    byMember.set(entry.member.memberId, {
      member: entry.member,
      laps: entry.laps + (counted?.laps ?? 0),
      finds: entry.finds + (counted?.finds ?? 0),
      points: entry.points + (counted?.points ?? 0),
    });
  }

  return [...byMember.values()].sort(
    (left, right) => right.points - left.points || right.finds - left.finds,
  );
};

export const useGuildHeroRunRanking = (week: GetHeroRunRankingWeek) => {
  const scope = useGuildWorldScope();
  const guildId = scope.guildId ?? "";

  return useQueries({
    queries: (scope.worlds ?? []).map((world) =>
      getGetHeroRunRankingQueryOptions(
        { guildId },
        { world, week },
        { query: { staleTime: 60_000 } },
      ),
    ),
    combine: (results) => {
      const { data, ...state } = combineWorldQueries(scope, results);

      return {
        ...state,
        data: data && mergeEntries(data),
      };
    },
  });
};
