import { MyReservationsCardSkeleton } from "@/features/user/reservations/my-reservations-card-skeleton";
import { DashboardRecentBattlesSkeleton } from "./components/dashboard-recent-battles-skeleton";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { Clock, Crown, Swords, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BandSection } from "@lootlog/ui/components/band-section";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { DashboardColumns } from "./dashboard-columns";
import { LiveFeedSkeleton } from "./feed/live-feed-skeleton";

const TODAY_TILES = [
  { key: "kills", icon: Swords },
  { key: "online", icon: Clock },
  { key: "streak", icon: Zap },
  { key: "weekMonster", icon: Crown },
] as const;

export function DashboardPageSkeleton() {
  const { t } = useTranslation();

  return (
    <ScrollArea data-under-top-bar className="h-full min-h-0">
      <div
        className="flex min-w-0 flex-col xl:h-full"
        role="status"
        aria-label={t("common.loading")}
      >
        <BandSection
          id="dashboard-today-skeleton"
          title={t("statistics.today.title")}
          tiled
        >
          <StatsTileGrid className="sm:grid-cols-2 xl:grid-cols-4">
            {TODAY_TILES.map(({ key, icon }) => (
              <StatsTile
                key={key}
                icon={icon}
                label={
                  key === "streak"
                    ? t("kills.records.streak")
                    : t(`statistics.today.${key}`)
                }
                value={
                  <Skeleton
                    className={key === "online" ? "h-7 w-20" : "h-7 w-16"}
                  />
                }
              />
            ))}
          </StatsTileGrid>
        </BandSection>
        <DashboardColumns
          feed={
            <BandSection
              id="dashboard-feed-skeleton"
              title={t("statistics.feedTitle")}
              tiled
            >
              <div aria-hidden className="h-px" />
              <LiveFeedSkeleton />
            </BandSection>
          }
          reservations={
            <BandSection
              id="dashboard-reservations-skeleton"
              title={t("reservations.my.title")}
              tiled
            >
              <MyReservationsCardSkeleton />
            </BandSection>
          }
          aside={
            <BandSection
              id="dashboard-battles-skeleton"
              title={t("statistics.recentBattles.title")}
              tiled
            >
              <DashboardRecentBattlesSkeleton />
            </BandSection>
          }
        />
      </div>
    </ScrollArea>
  );
}
