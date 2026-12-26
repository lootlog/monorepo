import { StatsFilterActions } from "./stats-filter-actions";
import { TOOLBAR_BUTTON } from "@/components/common/toolbar-button";
import { Period } from "@lootlog/schema/http-scalars";
import { DEFAULT_LOOT_STATS_PERIOD } from "../hooks/use-loot-stats-settings";
import { FilterBar } from "@/components/common/filter-bar";
import { PeriodSelector } from "@/components/filters/period-selector";
import type { ComponentProps, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { Ban, Check } from "lucide-react";
import { LootStatsStackedFilters } from "./loot-stats-stacked-filters";

type LootStatsFilterBarProps = ComponentProps<
  typeof LootStatsStackedFilters
> & {
  toolbarMeta: ReactNode;
  onClearFilters: () => void;
};

export const LootStatsFilterBar = ({
  toolbarMeta,
  onClearFilters,
  ...props
}: LootStatsFilterBarProps) => {
  const { t } = useTranslation();

  const activeCount = [
    props.period !== DEFAULT_LOOT_STATS_PERIOD,
    props.excludeColossus,
  ].filter(Boolean).length;

  return (
    <FilterBar
      toolbarMeta={toolbarMeta}
      ariaLabel={t("kills.filters.title")}
      stackedFilters={<LootStatsStackedFilters {...props} />}
      activeFilterCount={activeCount}
      clearFiltersLabel={t("kills.filters.clear")}
      onClearFilters={onClearFilters}
    >
      <StatsFilterActions activeCount={activeCount} onClear={onClearFilters}>
        <PeriodSelector
          options={Period.literals}
          value={props.period}
          onValueChange={props.onPeriodChange}
          active={props.period !== DEFAULT_LOOT_STATS_PERIOD}
        />
        <Button
          type="button"
          {...TOOLBAR_BUTTON}
          aria-pressed={props.excludeColossus}
          data-active={props.excludeColossus || undefined}
          onClick={() => props.onExcludeColossusChange(!props.excludeColossus)}
        >
          {props.excludeColossus ? (
            <Check aria-hidden="true" />
          ) : (
            <Ban className="text-muted-foreground" aria-hidden="true" />
          )}
          {t("loots.stats.excludeColossus")}
        </Button>
      </StatsFilterActions>
    </FilterBar>
  );
};
