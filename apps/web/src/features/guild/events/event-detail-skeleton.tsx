import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import { RecentKillsSkeleton } from "./components/kills/recent-kills-skeleton";
import { BandSection } from "@lootlog/ui/components/band-section";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { useTranslation } from "react-i18next";
import { EventHeaderSkeleton } from "./components/header/event-header-skeleton";
import { EmbeddedLootRowsSkeleton } from "./components/shared/embedded-loot-rows-skeleton";
import { EventOverviewRail } from "./event-overview-rail";
import { TableRowsSkeleton } from "@/components/ui/table-rows-skeleton";

export const EventDetailSkeleton = () => {
  const { t } = useTranslation();

  return (
    <ScrollArea data-under-top-bar className="min-h-0 flex-1">
      <EventHeaderSkeleton tab="overview" />
      <div aria-busy="true" className="min-w-0">
        <EventOverviewRail
          heroes={
            <BandSection
              id="event-heroes-skeleton"
              title={t("events.heroes.title")}
              tiled
            >
              <TableRowsSkeleton
                rows={3}
                withHeader
                withNpcTile
                mobileList={
                  <CardListSkeleton
                    rows={3}
                    card={<ListTileSkeleton actions={1} />}
                  />
                }
              />
            </BandSection>
          }
          ranking={
            <StatsLeaderboardSection
              title={t("events.ranking.title")}
              loadingRows={10}
              isLoading
            >
              {null}
            </StatsLeaderboardSection>
          }
          activity={
            <>
              <BandSection
                id="event-kills-skeleton"
                title={t("events.kills.recentTitle")}
                tiled
              >
                <RecentKillsSkeleton rows={10} />
              </BandSection>
              <BandSection
                id="event-loots-skeleton"
                title={t("events.loots.title")}
                tiled
              >
                <EmbeddedLootRowsSkeleton rows={3} />
              </BandSection>
            </>
          }
        />
      </div>
    </ScrollArea>
  );
};
