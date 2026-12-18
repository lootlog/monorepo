import { StatsMobileListSkeleton } from "@/components/common/stats-mobile-list-skeleton";
import { TableRowsSkeleton } from "@/components/ui/table-rows-skeleton";
import { useTranslation } from "react-i18next";
import type { StatisticsSortTab } from "./statistics-search";

export function StatisticsTableSkeleton({
  tab,
  showCharacters,
}: {
  tab: StatisticsSortTab;
  showCharacters?: boolean;
}) {
  const { t } = useTranslation();
  const isMonster = tab === "monsters";

  return (
    <div role="status" aria-label={t("common.loading")}>
      <TableRowsSkeleton
        withHeader
        withNpcTile={isMonster}
        trailingColumns={isMonster || showCharacters ? 5 : 4}
        mobileList={
          <StatsMobileListSkeleton media={isMonster ? "npcTile" : "item"} />
        }
      />
    </div>
  );
}
