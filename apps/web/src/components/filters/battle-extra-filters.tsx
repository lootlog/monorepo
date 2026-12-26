import { Checkbox } from "@lootlog/ui/components/checkbox";
import { Label } from "@lootlog/ui/components/label";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { FilterPanelField } from "./filter-panel-field";
import { LevelRangeFilter } from "./level-range-filter";
import type { LevelRangeInputsProps } from "./level-range-inputs";

export type BattleExtraFiltersProps = LevelRangeInputsProps & {
  onPhChange?: (checked: boolean) => void;
  ph?: boolean;
};

export function BattleExtraFilters({
  ph,
  onPhChange,
  ...levels
}: BattleExtraFiltersProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <>
      <FilterPanelField label={t("battlePanel.filters.levelRange")}>
        <LevelRangeFilter variant="filled" {...levels} />
      </FilterPanelField>
      {onPhChange && (
        <FilterPanelField>
          <div className="flex items-center gap-3">
            <Label htmlFor={id} className="flex-1 cursor-pointer text-sm">
              {t("battlePanel.filters.honorPoints")}
            </Label>
            <Checkbox
              id={id}
              checked={ph === true}
              onCheckedChange={onPhChange}
            />
          </div>
        </FilterPanelField>
      )}
    </>
  );
}
