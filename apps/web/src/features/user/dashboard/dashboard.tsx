import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { useTranslation } from "react-i18next";
import { MyReservationsCard } from "../reservations/my-reservations-card";
import { DashboardLiveFeed } from "./feed/dashboard-live-feed";
import { DashboardRecentBattles } from "./components/dashboard-recent-battles";
import { DashboardActivity } from "./components/dashboard-activity";
import { DashboardToday } from "./components/dashboard-today";
import { DashboardWrapped } from "./components/dashboard-wrapped";
import { DashboardOnboarding } from "./onboarding/dashboard-onboarding";
import { DashboardColumns } from "./dashboard-columns";

export const Dashboard = () => {
  const { t } = useTranslation();

  return (
    <ScrollArea data-under-top-bar className="h-full min-h-0">
      <div className="flex min-w-0 flex-col xl:h-full">
        <h1 className="sr-only">{t("statistics.dashboard")}</h1>
        <DashboardOnboarding />
        <DashboardToday />
        <DashboardColumns
          feed={<DashboardLiveFeed />}
          reservations={<MyReservationsCard />}
          aside={
            <>
              <DashboardWrapped />
              <DashboardRecentBattles />
              <DashboardActivity />
            </>
          }
        />
      </div>
    </ScrollArea>
  );
};
