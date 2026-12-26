import { getBattleFilterOptions } from "../utils/battle-filter-options";
import { BattleExtraFilters } from "@/components/filters/battle-extra-filters";
import { FilterPanelField } from "@/components/filters/filter-panel-field";
import {
  createBattleFilterHandlers,
  type BattleFilters,
} from "../utils/battle-filter-handlers";
import { FilterPills } from "@lootlog/ui/components/filter-pills";
import { useTranslation } from "react-i18next";
import { BattleWorldFilter } from "./battle-world-filter";

type BattlesListStackedFiltersProps = {
  filters: BattleFilters;
  onFiltersChange: (filters: BattleFilters) => void;
  worlds: string[];
};

const selectedValues = <T extends string>(
  options: { value: T }[],
  values: string[],
) => {
  const selected = values.filter((value): value is T =>
    options.some((option) => option.value === value),
  );

  return selected.length ? selected : undefined;
};

export const BattlesListStackedFilters = ({
  filters,
  onFiltersChange,
  worlds,
}: BattlesListStackedFiltersProps) => {
  const {
    handlePhToggle,
    handleMinLevelChange,
    handleMaxLevelChange,
    handleWorldChange,
  } = createBattleFilterHandlers(filters, onFiltersChange);

  const { t } = useTranslation();

  const { battleTypes, battleResults } = getBattleFilterOptions(t);

  return (
    <>
      <FilterPanelField label={t("battlePanel.filters.world")}>
        <BattleWorldFilter
          worlds={worlds}
          value={filters.world}
          onValueChange={handleWorldChange}
        />
      </FilterPanelField>
      <FilterPanelField>
        <div className="grid gap-4">
          <FilterPills
            layout="three-columns"
            options={battleResults}
            label={t("battlePanel.filters.battleResult")}
            value={filters.result ?? []}
            onValueChange={(values) =>
              onFiltersChange({
                ...filters,
                result: selectedValues(battleResults, values),
              })
            }
          />
          <FilterPills
            layout="two-columns"
            options={battleTypes}
            label={t("battlePanel.filters.battleType")}
            value={filters.type ?? []}
            onValueChange={(values) =>
              onFiltersChange({
                ...filters,
                type: selectedValues(battleTypes, values),
              })
            }
          />
        </div>
      </FilterPanelField>
      <BattleExtraFilters
        minLevel={filters.minLevel}
        maxLevel={filters.maxLevel}
        onMinLevelChange={handleMinLevelChange}
        onMaxLevelChange={handleMaxLevelChange}
        ph={filters.ph}
        onPhChange={handlePhToggle}
      />
    </>
  );
};
