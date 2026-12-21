import { ResultsSurface } from "@/components/common/results-surface";
import { useTranslation } from "react-i18next";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { EventLoadError } from "./components/event-load-error";
import { EventMemberSkeleton } from "./event-member-skeleton";
import { useState } from "react";
import { DetailPage } from "@/components/common/detail-page";
import { MemberIdentity } from "@/components/common/member-identity";
import { getDiscordAvatarUrl } from "@lootlog/domain/discord-avatar";
import {
  useGetEventHeroStats,
  useListEventRanking,
  useShowEvent,
} from "@lootlog/client/main";
import {
  discordRoleCssColor,
  getMemberDisplayRole,
} from "@lootlog/domain/member-display-role";
import { EventParticipationConfirmationDialog } from "./components/dialogs/event-participation-confirmation-dialog";
import { HeroTabs } from "./components/shared/hero-tabs";
import { MemberDailySummary } from "./components/member-kills/member-daily-summary";
import { MemberKillsList } from "./components/member-kills/member-kills-list";
import { MemberEventMeta } from "./components/member-kills/member-event-meta";
import { MemberSummaryStrip } from "./components/member-kills/member-summary-strip";
import { EVENT_HISTORY_PAGE_SIZE } from "./components/shared/event-history-page-size";
import type {
  MemberIdentity as KillHistoryMember,
  MemberStatsSummary,
} from "./components/member-kills/member-kills-view-model";
import { useEventMemberKillHistory } from "./hooks/queries/use-event-member-kill-history";
import type { EventHeroNpc, EventRanking } from "@/lib/api/event-types";

type RankingSummaryInput = Pick<
  EventRanking,
  "totalKills" | "totalPoints" | "totalTimeSeconds" | "avgAfkPercentage"
>;

const buildStatsSummary = (
  rankings: RankingSummaryInput[],
): MemberStatsSummary => {
  const totalKills = rankings.reduce(
    (sum, ranking) => sum + ranking.totalKills,
    0,
  );

  const totalPoints = rankings.reduce(
    (sum, ranking) => sum + ranking.totalPoints,
    0,
  );

  const totalTimeSeconds = rankings.reduce(
    (sum, ranking) => sum + ranking.totalTimeSeconds,
    0,
  );

  const weightedAfkSum = rankings.reduce(
    (sum, ranking) => sum + ranking.avgAfkPercentage * ranking.totalKills,
    0,
  );

  return {
    totalKills,
    totalPoints,
    totalTimeSeconds,
    avgAfkPercentage: totalKills > 0 ? weightedAfkSum / totalKills : 0,
    avgPointsPerKill: totalKills > 0 ? totalPoints / totalKills : 0,
    avgTimePerKillSeconds: totalKills > 0 ? totalTimeSeconds / totalKills : 0,
  };
};

const buildContextStats = ({
  memberRankings,
  selectedHero,
}: {
  memberRankings: EventRanking[];
  selectedHero?: EventHeroNpc;
}) => {
  if (!selectedHero) {
    return buildStatsSummary(memberRankings);
  }

  const selectedRanking = memberRankings.find(
    (entry) => entry.heroNpcName === selectedHero.npcName,
  );

  return buildStatsSummary(selectedRanking ? [selectedRanking] : []);
};

const getRankingPlace = (
  rankings: EventRanking[],
  memberId: number,
  heroName: string,
) => {
  const heroRankings = rankings
    .filter((ranking) => ranking.heroNpcName === heroName)
    .sort((left, right) => right.totalPoints - left.totalPoints);

  const index = heroRankings.findIndex(
    (ranking) => ranking.memberId === memberId,
  );

  return index < 0
    ? undefined
    : { position: index + 1, playerCount: heroRankings.length };
};

const getMemberEventContext = ({
  heroes,
  selectedHero,
  rankings,
  memberRankings,
  memberId,
  heroStats,
}: {
  heroes: EventHeroNpc[];
  selectedHero?: EventHeroNpc;
  rankings: EventRanking[];
  memberRankings: EventRanking[];
  memberId: number;
  heroStats?: { heroId: string; killCount: number }[];
}) => {
  const rankingHero =
    selectedHero ?? (heroes.length === 1 ? heroes[0] : undefined);

  return {
    rankingPlace: rankingHero
      ? getRankingPlace(rankings, memberId, rankingHero.npcName)
      : undefined,
    eventKillCount: heroStats
      ?.filter((stats) => !selectedHero || stats.heroId === selectedHero.id)
      .reduce((sum, stats) => sum + stats.killCount, 0),
    roleColor:
      discordRoleCssColor(
        getMemberDisplayRole(memberRankings[0]?.member.roles)?.color,
      ) ?? undefined,
  };
};

const getMemberName = (
  member: KillHistoryMember | undefined,
  memberId: string,
) => member?.name ?? `#${memberId}`;

type EventMemberKillsPageContentProps = {
  guildId?: string;
  eventId?: string;
  memberId?: string;
  initialHeroId?: string;
};

export const EventMemberKillsPageContent = ({
  guildId,
  eventId,
  memberId,
  initialHeroId,
}: EventMemberKillsPageContentProps) => {
  const { t } = useTranslation();

  const [selectedHeroId, setSelectedHeroId] = useState<string | undefined>(
    initialHeroId,
  );

  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(
    null,
  );

  const hasEventRouteParams = Boolean(guildId && eventId);
  const queryGuildId = guildId ?? "";
  const queryEventId = eventId ?? "";
  const queryMemberId = memberId ?? "";

  const {
    data: event,
    isLoading: eventLoading,
    error: eventError,
    refetch: refetchEvent,
  } = useShowEvent(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
    },
    {
      query: {
        enabled: hasEventRouteParams,
      },
    },
  );

  const killsQuery = useEventMemberKillHistory({
    guildId: queryGuildId,
    eventId: queryEventId,
    memberId: queryMemberId,
    heroId: selectedHeroId,
    limit: EVENT_HISTORY_PAGE_SIZE,
  });

  const {
    data: rankings = [],
    error: rankingError,
    refetch: refetchRanking,
    isLoading: rankingLoading,
    isFetching: rankingFetching,
  } = useListEventRanking(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
    },
    undefined,
    {
      query: {
        enabled: hasEventRouteParams,
      },
    },
  );

  const { data: heroStats } = useGetEventHeroStats(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
    },
    {
      query: {
        enabled: hasEventRouteParams,
      },
    },
  );

  if (eventLoading) {
    return <EventMemberSkeleton />;
  }

  if (eventError || !event) {
    return (
      <EventLoadError
        backTo="event"
        guildId={queryGuildId}
        eventId={queryEventId}
        error={eventError}
        onRetry={() => refetchEvent()}
      />
    );
  }

  const heroes = event.heroNpcs;
  const allKills = killsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const member = killsQuery.data?.pages[0]?.member;
  const memberIdNumber = Number.parseInt(queryMemberId, 10);

  const selectedHero = heroes.find((hero) => hero.id === selectedHeroId);

  const memberRankings = rankings.filter(
    (ranking) => ranking.memberId === memberIdNumber,
  );

  const contextStats = buildContextStats({
    memberRankings,
    selectedHero,
  });

  const { rankingPlace, eventKillCount, roleColor } = getMemberEventContext({
    heroes,
    selectedHero,
    rankings,
    memberRankings,
    memberId: memberIdNumber,
    heroStats,
  });

  return (
    <DetailPage
      name={getMemberName(member, queryMemberId)}
      nameStyle={{ color: roleColor }}
      media={
        member && (
          <MemberIdentity
            member={{ memberId: memberIdNumber }}
            fallback={{
              name: member.name,
              avatarUrl: getDiscordAvatarUrl(member.userId, member.avatar, 64),
            }}
            display="avatar"
            className="shrink-0"
            avatarClassName="size-5"
          />
        )
      }
      meta={
        <MemberEventMeta eventName={event.name} rankingPlace={rankingPlace} />
      }
      scrollRef={setScrollElement}
    >
      <EventParticipationConfirmationDialog
        guildId={guildId}
        eventId={eventId}
      />
      <ResultsSurface
        search={
          heroes.length > 1 && (
            <HeroTabs
              placement="page"
              heroes={heroes}
              includeAll
              value={selectedHeroId}
              onValueChange={setSelectedHeroId}
            />
          )
        }
      >
        {rankingError ? (
          <QueryErrorNotice
            message={t("events.ranking.error")}
            isRetrying={rankingFetching}
            onRetry={() => void refetchRanking()}
          />
        ) : rankingLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <MemberSummaryStrip
            contextStats={contextStats}
            eventKillCount={eventKillCount}
          />
        )}
        <MemberDailySummary
          kills={allKills}
          discordId={member?.userId}
          partial={killsQuery.hasNextPage}
          unavailable={killsQuery.isError}
        />
        <MemberKillsList
          guildId={queryGuildId}
          eventId={queryEventId}
          scrollElement={scrollElement}
          resetKey={selectedHeroId ?? "all"}
          allKills={allKills}
          query={killsQuery}
          onShowAllHeroes={
            selectedHeroId ? () => setSelectedHeroId(undefined) : undefined
          }
        />
      </ResultsSurface>
    </DetailPage>
  );
};
