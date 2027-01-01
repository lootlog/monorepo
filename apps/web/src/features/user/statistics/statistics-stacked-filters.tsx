import { WorldSwitcher } from "@/components/common/world-switcher";
import { FilterPanelField } from "@/components/filters/filter-panel-field";
import { KillStatsNpcTypeSelect } from "@/features/kills/components/kill-stats-npc-type-select";
import { TRACKABLE_NPC_TYPES } from "@lootlog/domain/npc-type";
import { useTranslation } from "react-i18next";
import type { StatisticsFiltersProps } from "./statistics-filters";
import { toNpcType } from "./statistics-search";
import { StatisticsPeriodSelect } from "./statistics-period-select";
import { StatisticsExcludedCharacters } from "./statistics-excluded-characters";
import { StatisticsSortSelect } from "./statistics-sort-select";

export function StatisticsStackedFilters({
  world,
  worlds,
  onWorldChange,
  days,
  onDaysChange,
  npcType,
  lootSearch,
  sort,
}: StatisticsFiltersProps) {
  const { t } = useTranslation();

  return (
    <>
      <FilterPanelField label={t("kills.filters.world")}>
        <WorldSwitcher
          value={world ?? null}
          onValueChange={(next) => onWorldChange(next ?? undefined)}
          worlds={worlds}
          showAllOption
          width="w-full"
        />
      </FilterPanelField>
      <FilterPanelField label={t("kills.filters.period")}>
        <StatisticsPeriodSelect
          value={days}
          onValueChange={onDaysChange}
          width="w-full"
        />
      </FilterPanelField>
      {lootSearch && (
        <FilterPanelField label={t("statistics.excludeCharacters")}>
          <StatisticsExcludedCharacters search={lootSearch} width="w-full" />
        </FilterPanelField>
      )}
      {npcType && (
        <FilterPanelField label={t("kills.filters.npcType")}>
          <KillStatsNpcTypeSelect
            types={TRACKABLE_NPC_TYPES}
            value={npcType.value}
            onValueChange={(type) => npcType.onChange(toNpcType(type))}
            width="w-full"
          />
        </FilterPanelField>
      )}
      {sort && (
        <StatisticsSortSelect
          tab={sort.tab}
          fields={sort.fields}
          value={sort.value}
          onValueChange={sort.onChange}
        />
      )}
    </>
  );
}
