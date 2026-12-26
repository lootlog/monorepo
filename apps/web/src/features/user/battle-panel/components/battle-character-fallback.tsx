import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Swords } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StatisticsQueryPanel } from "../battle-panel-statistics/components/statistics-query-panel";

type BattleCharacterFallbackProps = {
  query: ComponentProps<typeof StatisticsQueryPanel>["query"] & {
    isPending: boolean;
  };
  loading: ReactNode;
};

export function BattleCharacterFallback({
  query,
  loading,
}: BattleCharacterFallbackProps) {
  const { t } = useTranslation();

  if (query.isPending) return loading;

  return (
    <StatisticsQueryPanel query={query}>
      <div className="p-3">
        <EmptyState
          fill
          scene="battle"
          icon={Swords}
          title={t("battlePanel.statistics.empty.title")}
        />
      </div>
    </StatisticsQueryPanel>
  );
}
