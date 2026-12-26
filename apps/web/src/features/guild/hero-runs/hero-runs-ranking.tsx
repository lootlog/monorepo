import { Button } from "@lootlog/ui/components/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@lootlog/ui/components/popover";
import { Info } from "lucide-react";
import { GetHeroRunRankingWeek } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";

import { MemberIdentity } from "@/components/common/member-identity";
import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { StatsLeaderboardRow } from "@/components/common/stats-leaderboard-row";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import { useSession } from "@/hooks/auth/use-session";
import { HeroRunsSkeleton } from "./hero-runs-skeleton";
import { useGuildHeroRunRanking } from "./use-guild-hero-run-ranking";

export const HeroRunsRanking = ({
  week,
  onWeekChange,
}: {
  week: GetHeroRunRankingWeek;
  onWeekChange: (week: GetHeroRunRankingWeek) => void;
}) => {
  const { t } = useTranslation();
  const userId = useSession().data?.user.id;
  const query = useGuildHeroRunRanking(week);
  const entries = query.data ?? [];

  const places = new Map<number, number>();

  const ranked = entries.map((entry, index) => {
    const rank = places.get(entry.points) ?? index + 1;
    places.set(entry.points, rank);

    return { ...entry, rank };
  });

  return (
    <StatsLeaderboardSection
      queryState={{
        query,
        errorMessage: t("heroRuns.ranking.loadError"),
        loading: <HeroRunsSkeleton />,
      }}
      title={t("heroRuns.ranking.title")}
      actions={
        <>
          <FilterPopover
            size="sm"
            variant="ghost"
            align="end"
            width="w-auto"
            contentClassName="w-40"
            placeholder={t("heroRuns.ranking.weekLabel")}
            value={week}
            showSearch={false}
            options={Object.values(GetHeroRunRankingWeek).map((value) => ({
              value,
              label: t(`heroRuns.ranking.week.${value}`),
            }))}
            onValueChange={onWeekChange}
          />
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("heroRuns.ranking.rules")}
                >
                  <Info aria-hidden />
                </Button>
              }
            />
            <PopoverContent
              align="end"
              className="max-w-[calc(100vw-2rem)] text-sm"
            >
              {t("heroRuns.ranking.description")}
            </PopoverContent>
          </Popover>
        </>
      }
      emptyMessage={
        entries.length === 0
          ? t(
              week === "PREVIOUS"
                ? "heroRuns.ranking.emptyPrevious"
                : "heroRuns.ranking.empty",
            )
          : undefined
      }
    >
      {ranked.map(({ member, laps, finds, points, rank }) => (
        <StatsLeaderboardRow
          key={member.memberId}
          fullList
          rank={rank}
          title={
            <MemberIdentity
              member={{ memberId: member.memberId }}
              fallback={{
                name: member.displayName,
                avatarUrl: member.avatarUrl,
              }}
              display="name"
              nameClassName="whitespace-normal wrap-anywhere leading-5"
            />
          }
          subtitle={`${t("heroRuns.ranking.laps", { count: laps })} · ${t("heroRuns.ranking.finds", { count: finds })}`}
          value={points}
          isViewer={userId !== undefined && member.userId === userId}
        />
      ))}
    </StatsLeaderboardSection>
  );
};
