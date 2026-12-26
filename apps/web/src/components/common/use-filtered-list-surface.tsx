import { FilterPills } from "@lootlog/ui/components/filter-pills";
import { countBy } from "es-toolkit";
import { normalizeSearchText } from "@lootlog/domain/text-fold";
import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { CircleDot, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FilterPanelField } from "@/components/filters/filter-panel-field";
import { FilterOptionCount } from "./filter-option-count";
import { KillStatsSearch } from "./kill-stats-search";

type Options<T> = {
  items: T[];
  searchLabel: string;
  searchText: (item: T) => string;
  filterLabel: string;
  filterIcon?: LucideIcon;
  group: (item: T) => string;
  describe: (group: string) => string;
};

export function useFilteredListSurface<T>({
  items,
  searchLabel,
  searchText,
  filterLabel,
  filterIcon = CircleDot,
  group,
  describe,
}: Options<T>) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const query = normalizeSearchText(search);

  const matches = items.filter(
    (item) => !query || normalizeSearchText(searchText(item)).includes(query),
  );

  const counts = countBy(matches, group);

  const groups = new Set(items.map(group));

  const options = Array.from(new Set([...groups, ...selected]), (value) => {
    const label = describe(value);

    return {
      value,
      label,
      render: () => (
        <FilterOptionCount label={label} count={counts[value] ?? 0} />
      ),
    };
  });

  const toggle = (value: string) =>
    setSelected((current) =>
      current.includes(value)
        ? current.filter((key) => key !== value)
        : [...current, value],
    );

  const clear = () => {
    setSearch("");
    setSelected([]);
  };

  const filters =
    options.length > 1 || selected.length ? (
      <FilterPopover
        options={options}
        value={selected}
        onValueChange={toggle}
        placeholder={filterLabel}
        icon={filterIcon}
        multiSelect
        showSearch={false}
        renderTriggerLabel={(count) =>
          count === 0
            ? filterLabel
            : count === 1 && selected[0]
              ? describe(selected[0])
              : t("common.filters.selectedCount", { count })
        }
      />
    ) : undefined;

  return {
    visible: selected.length
      ? matches.filter((item) => selected.includes(group(item)))
      : matches,
    filtered: Boolean(query || selected.length),
    clear,
    surface: {
      search: (
        <KillStatsSearch
          placeholder={searchLabel}
          value={search}
          onChange={setSearch}
        />
      ),
      filters,
      stackedFilters: filters && (
        <FilterPanelField>
          <FilterPills
            layout={options.length === 2 ? "two-columns" : "wrap"}
            label={filterLabel}
            options={options.map(({ value, label }) => ({
              value,
              label: `${label} (${counts[value] ?? 0})`,
            }))}
            value={selected}
            onValueChange={setSelected}
          />
        </FilterPanelField>
      ),
      chips: selected.map((value) => ({
        id: value,
        label: describe(value),
        onRemove: () => toggle(value),
      })),
      onClearFilters: clear,
      clearFiltersLabel: t("common.actions.clearFilters"),
      scrollResetKey: JSON.stringify([search, selected]),
    },
  };
}
