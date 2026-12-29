import { FilterChipTrigger } from "@lootlog/ui/components/filter-chip-trigger";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  BattleExtraFilters,
  type BattleExtraFiltersProps,
} from "./battle-extra-filters";

export const MoreFiltersPopover = (props: BattleExtraFiltersProps) => {
  const { t } = useTranslation();
  const { minLevel, maxLevel, onPhChange, ph } = props;

  const extraFiltersCount =
    ((minLevel ?? 1) !== 1 || (maxLevel ?? 500) !== 500 ? 1 : 0) +
    (onPhChange && ph ? 1 : 0);

  const moreLabel =
    extraFiltersCount > 0
      ? t("battlePanel.filters.moreWithCount", { count: extraFiltersCount })
      : t("battlePanel.filters.more");

  return (
    <Popover>
      <PopoverTrigger
        render={
          <FilterChipTrigger
            type="button"
            icon={SlidersHorizontal}
            value={moreLabel}
            active={extraFiltersCount > 0}
          />
        }
      />
      <PopoverContent
        align="end"
        className="w-80 p-0 [&>*:last-child]:border-b-0"
      >
        <BattleExtraFilters {...props} />
      </PopoverContent>
    </Popover>
  );
};
