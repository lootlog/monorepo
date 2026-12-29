import { Period } from "@lootlog/schema/http-scalars";
import { FilterPanelField } from "@/components/filters/filter-panel-field";
import { BattleExtraFilters } from "@/components/filters/battle-extra-filters";
import { PeriodSelector } from "@/components/filters/period-selector";
import { useTranslation } from "react-i18next";
import type { StatisticsFiltersProps } from "./statistics-filter-toolbar";

export const StatisticsStackedFilters = ({
  period,
  onPeriodChange,
  ...filters
}: StatisticsFiltersProps) => {
  const { t } = useTranslation();

  return (
    <>
      <FilterPanelField label={t("battlePanel.filters.period")}>
        <PeriodSelector
          options={Period.literals}
          value={period}
          onValueChange={onPeriodChange}
          width="w-full"
        />
      </FilterPanelField>
      <BattleExtraFilters {...filters} />
    </>
  );
};
