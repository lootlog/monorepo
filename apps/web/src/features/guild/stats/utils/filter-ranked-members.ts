import {
  sortStatisticsRows,
  type StatsSort,
} from "@/components/common/statistics-sort";
import type { KilledNpcType } from "@/constants/npc";
import type { GuildKillStatsResponseDtoMemberRankingItem } from "@lootlog/client/main";
import { normalizeSearchText } from "@lootlog/domain/text-fold";

export function filterRankedMembers<T extends { member: { name: string } }>(
  entries: readonly T[],
  search: string,
) {
  const needle = normalizeSearchText(search);

  return entries.flatMap((entry, index) =>
    !needle || normalizeSearchText(entry.member.name).includes(needle)
      ? [{ ...entry, rank: index + 1 }]
      : [],
  );
}

export type RankingSort = StatsSort<KilledNpcType | "total">;

export function rankMembers(
  entries: readonly GuildKillStatsResponseDtoMemberRankingItem[],
  search: string,
  { field, asc }: RankingSort,
) {
  const ordered =
    field === "total"
      ? entries
      : sortStatisticsRows(
          entries,
          (entry) => entry.participationsByType[field] ?? 0,
          false,
        );

  const ranked = filterRankedMembers(ordered, search);

  return asc ? ranked.reverse() : ranked;
}
