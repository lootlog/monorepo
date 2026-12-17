import { LevelRangeFilter } from "@/components/filters/level-range-filter";
import { useTranslation } from "react-i18next";
import { toLevelFilterValue } from "./use-loot-filters-sidebar";

type LootLevelRangeFilterProps = {
  min: number | undefined;
  max: number | undefined;
  onChange: (range: { min?: string; max?: string }) => void;
};

export const LootLevelRangeFilter = ({
  min,
  max,
  onChange,
}: LootLevelRangeFilterProps) => {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-3">
      <span className="shrink-0 text-xs font-medium text-muted-foreground">
        {t("loots.filtersPanel.common.levelRange")}
      </span>
      <LevelRangeFilter
        size="default"
        className="max-w-52 ml-auto"
        minLevel={min}
        maxLevel={max}
        onMinLevelChange={(value) =>
          onChange({ min: toLevelFilterValue(value) })
        }
        onMaxLevelChange={(value) =>
          onChange({ max: toLevelFilterValue(value) })
        }
      />
    </div>
  );
};
