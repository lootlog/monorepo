import { useCursorStack } from "@/hooks/use-cursor-stack";
import { useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { useGetMemberKills } from "@lootlog/client/main";

import { discordRoleCssColor } from "@lootlog/domain/member-display-role";
import { useGuildMemberMap } from "@/hooks/api/use-guild-member-map";
import { useStatsSettings } from "./hooks/use-stats-settings";

import {
  buildMemberKillsParams,
  DEFAULT_MEMBER_KILLS_LIMIT,
} from "./utils/build-stats-query-params";

const ITEMS_PER_PAGE = DEFAULT_MEMBER_KILLS_LIMIT;

export function useMemberStatsPage() {
  const { t } = useTranslation();

  const { memberId, guildId } = useParams({
    from: "/_authenticated/$guildId/stats/members/$memberId",
  });

  const {
    settings,
    searchDraft,
    hasActiveFilters,
    npcFilters: filterProps,
    setSearch,
    resetFilters,
  } = useStatsSettings();

  const filterParams = buildMemberKillsParams(settings);

  const pages = useCursorStack(
    JSON.stringify({ guildId, memberId, filterParams }),
  );

  const query = useGetMemberKills(
    {
      guildId,
      memberId,
    },
    buildMemberKillsParams(settings, pages.cursor),
    { query: { placeholderData: undefined } },
  );

  const { data } = query;
  const membersMap = useGuildMemberMap(guildId);

  const handleNextPage = () => {
    if (data?.nextCursor) pages.goToNext(data.nextCursor);
  };

  const guildMember = membersMap.get(data?.member?.userId ?? "");

  const memberColor = discordRoleCssColor(guildMember?.color) ?? "inherit";

  const member = data?.member;

  return {
    handleClearFilters: resetFilters,
    member,
    query,
    t,
    settings,
    hasActiveFilters,
    firstRank: pages.pageIndex * ITEMS_PER_PAGE,
    hasPrev: pages.hasPrev,
    memberColor,
    search: searchDraft,
    handleSearchChange: setSearch,
    filterProps,
    guildId,
    handlePreviousPage: pages.goToPrevious,
    handleNextPage,
  };
}
