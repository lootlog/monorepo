import { rankMembers } from "./utils/filter-ranked-members";
import { useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { getOffsetPagination } from "./utils/offset-pagination";

import { useGetGuildKillStats } from "@lootlog/client/main";

import { NPC_TYPES_STRONGEST_FIRST } from "@lootlog/domain/npc-type";
import { useStatsSettings } from "./hooks/use-stats-settings";
import { buildGuildKillStatsParams } from "./utils/build-stats-query-params";

const ITEMS_PER_PAGE = 20;

export const useStatsRankingModel = () => {
  const { t } = useTranslation();

  const { guildId } = useParams({
    from: "/_authenticated/$guildId/stats/ranking",
  });

  const {
    rankingSort,
    setRankingSort,
    settings,
    searchDraft,
    hasActiveFilters,
    pageIndex,
    setPageIndex,
    setMinLvl,
    setMaxLvl,
    setPeriod,
    setSearch,
    resetFilters,
  } = useStatsSettings();

  const killStatsParams = buildGuildKillStatsParams(settings);

  const query = useGetGuildKillStats({ guildId }, killStatsParams, {
    query: {
      enabled: Boolean(guildId),
      placeholderData: undefined,
    },
  });

  const memberRanking = query.data?.memberRanking ?? [];

  const activeNpcTypes = NPC_TYPES_STRONGEST_FIRST.filter((type) =>
    memberRanking.some(
      (member) => (member.participationsByType[type] ?? 0) > 0,
    ),
  );

  const field =
    activeNpcTypes.find((type) => type === rankingSort.field) ?? "total";

  const sort = { field, asc: rankingSort.asc } as const;
  const filteredRanking = rankMembers(memberRanking, settings.search, sort);

  const total = filteredRanking.length;

  const { cursor, hasNext, hasPrev, handleNextPage, handlePreviousPage } =
    getOffsetPagination(pageIndex, total, ITEMS_PER_PAGE, setPageIndex);

  const paginatedData = filteredRanking.slice(cursor, cursor + ITEMS_PER_PAGE);

  return {
    t,
    search: searchDraft,
    handleClearFilters: resetFilters,
    handleSearchChange: setSearch,
    settings,
    handleMinLvlChange: setMinLvl,
    handleMaxLvlChange: setMaxLvl,
    handlePeriodChange: setPeriod,
    query,
    paginatedData,
    hasActiveFilters,
    cursor,
    activeNpcTypes,
    sort,
    setRankingSort,
    guildId,
    total,
    hasPrev,
    hasNext,
    handlePreviousPage,
    handleNextPage,
  };
};
