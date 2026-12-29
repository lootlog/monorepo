import type { BattleExtraFiltersProps } from "@/components/filters/battle-extra-filters";
import { MoreFiltersPopover } from "@/components/filters/more-filters-popover";
import { PeriodSelector } from "@/components/filters/period-selector";
import { Period } from "@lootlog/schema/http-scalars";

export type StatisticsFiltersProps = BattleExtraFiltersProps & {
  period: Period;
  onPeriodChange: (period: Period) => void;
};

export const StatisticsFilterToolbar = ({
  period,
  onPeriodChange,
  ...filters
}: StatisticsFiltersProps) => (
  <>
    <PeriodSelector
      options={Period.literals}
      value={period}
      onValueChange={onPeriodChange}
      width="w-[170px]"
      active={period !== "30d"}
    />
    <MoreFiltersPopover {...filters} />
  </>
);
