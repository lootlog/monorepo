import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { ResultsSurface } from "@/components/common/results-surface";
import { FilterPanelField } from "@/components/filters/filter-panel-field";

type Props = Omit<
  ComponentProps<typeof ResultsSurface>,
  "stackedFilters" | "clearFiltersLabel"
>;

export function EventResultsSurface({ filters, ...props }: Props) {
  const { t } = useTranslation();

  return (
    <ResultsSurface
      {...props}
      filters={filters}
      stackedFilters={
        <FilterPanelField>
          <div className="grid gap-4">{filters}</div>
        </FilterPanelField>
      }
      clearFiltersLabel={t("common.actions.clearFilters")}
    />
  );
}
