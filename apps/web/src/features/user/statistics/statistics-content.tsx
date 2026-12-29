import type { UserKillAnalyticsResponseDto } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { StatisticsOverview } from "./statistics-overview";
import { StatisticsActivity } from "./statistics-activity";
import { StatisticsMonsters } from "./statistics-monsters";
import type { StatisticsSearch, StatisticsTab } from "./statistics-search";

export type StatisticsTabProps = {
  stale: boolean;
  canCompare: boolean;
  data: UserKillAnalyticsResponseDto;
  search: StatisticsSearch;
};

const tabs = {
  overview: StatisticsOverview,
  activity: StatisticsActivity,
  monsters: StatisticsMonsters,
};

export function StatisticsContent({
  tab,
  ...props
}: StatisticsTabProps & { tab: Exclude<StatisticsTab, "loots" | "legends"> }) {
  const { t } = useTranslation();
  const Content = tabs[tab];

  if (props.data.meta.coverage === "unavailable")
    return (
      <EmptyState
        fill
        scene="history"
        icon={BarChart3}
        title={t("statistics.unknown")}
      />
    );

  return <Content {...props} />;
}
