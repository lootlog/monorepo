import { getBattleFilterOptions } from "../utils/battle-filter-options";
import { MoreFiltersPopover } from "@/components/filters/more-filters-popover";
import { BattleWorldFilter } from "./battle-world-filter";
import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { Medal, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { BattleFilters } from "@/features/user/battle-panel/battle-panel-battles-list/utils/battle-filter-handlers";

type BattlesListFilterToolbarProps = {
  filters: BattleFilters;
  onMinLevelChange: (value: number | undefined) => void;
  onMaxLevelChange: (value: number | undefined) => void;
  onPhToggle: (checked: boolean) => void;
  onResultChange: (value: "won" | "lost" | "flee") => void;
  onTypeChange: (value: "solo" | "group") => void;
  onWorldChange: (value: string) => void;
  worlds: string[];
};

export const BattlesListFilterToolbar = ({
  filters,
  onMinLevelChange,
  onMaxLevelChange,
  onPhToggle,
  onResultChange,
  onTypeChange,
  onWorldChange,
  worlds,
}: BattlesListFilterToolbarProps) => {
  const { t } = useTranslation();

  const { battleTypes, battleResults } = getBattleFilterOptions(t);

  const selectedLabel =
    (
      options: { value: string; label: string }[],
      selected: string[] | undefined,
      placeholder: string,
    ) =>
    (count: number) => {
      if (count > 1) return t("battlePanel.filters.selectedCount", { count });

      return (
        options.find((option) => option.value === selected?.[0])?.label ??
        placeholder
      );
    };

  return (
    <>
      <BattleWorldFilter
        worlds={worlds}
        value={filters.world}
        onValueChange={onWorldChange}
      />
      <FilterPopover
        options={battleResults}
        value={filters.result}
        onValueChange={onResultChange}
        placeholder={t("battlePanel.filters.battleResultShort")}
        icon={Medal}
        width="w-[150px]"
        multiSelect
        showSearch={false}
        renderTriggerLabel={selectedLabel(
          battleResults,
          filters.result,
          t("battlePanel.filters.battleResultShort"),
        )}
      />

      <FilterPopover
        options={battleTypes}
        value={filters.type}
        onValueChange={onTypeChange}
        placeholder={t("battlePanel.filters.battleTypeShort")}
        icon={Users}
        width="w-[150px]"
        multiSelect
        showSearch={false}
        renderTriggerLabel={selectedLabel(
          battleTypes,
          filters.type,
          t("battlePanel.filters.battleTypeShort"),
        )}
      />

      <MoreFiltersPopover
        minLevel={filters.minLevel}
        maxLevel={filters.maxLevel}
        onMinLevelChange={onMinLevelChange}
        onMaxLevelChange={onMaxLevelChange}
        ph={filters.ph}
        onPhChange={onPhToggle}
      />
    </>
  );
};
