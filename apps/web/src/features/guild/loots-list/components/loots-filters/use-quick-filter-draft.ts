import { useState } from "react";
import { isEqual } from "es-toolkit";
import {
  lootsSearchParams,
  type LootsFilters,
} from "@/hooks/use-loots-filters";
import {
  LOOT_FILTER_SECTIONS,
  type LootFiltersState,
} from "./loot-filter-sections";
import type { QuickFilterColor } from "./quick-filter-colors";
import type { QuickFilterIcon } from "./quick-filter-icons";
import { useLootFilterFields } from "./use-loot-filter-fields";
import { quickFilterConditions } from "./use-loot-filters-sidebar";

export const useQuickFilterDraft = (
  state: LootFiltersState,
  editingId: string | null,
) => {
  const [original] = useState(() =>
    state.allQuickFilters.find((filter) => filter.id === editingId),
  );

  const [initialFilters] = useState<LootsFilters>(() => ({
    ...lootsSearchParams.read({}),
    ...(original?.filters ?? state.filters),
    search: "",
  }));

  const [filters, setFilters] = useState(initialFilters);

  const fields = useLootFilterFields(
    filters,
    (patch) => setFilters((current) => ({ ...current, ...patch })),
    0,
  );

  const conditions = quickFilterConditions(filters);
  const isEmpty = Object.keys(conditions).length === 0;

  const invalidRange = LOOT_FILTER_SECTIONS.find(({ key }) => {
    const { min, max } = fields.levelRanges[key];

    return min !== undefined && max !== undefined && min > max;
  });

  const duplicate = state.allQuickFilters.find(
    (filter) =>
      filter.id !== editingId &&
      isEqual(quickFilterConditions(filter.filters), conditions),
  );

  const save = (
    label: string,
    icon: QuickFilterIcon,
    color: QuickFilterColor,
  ) => {
    if (isEmpty || duplicate || invalidRange || !label.trim()) return;

    state.saveQuickFilter(editingId, label.trim(), icon, color, conditions);
  };

  const initialIcon: QuickFilterIcon =
    original && "iconKey" in original ? original.iconKey : "bookmark";

  return {
    fields,
    save,
    isEmpty,
    duplicateLabel: duplicate?.label,
    invalidRange,
    changedConditions: !isEqual(
      conditions,
      quickFilterConditions(initialFilters),
    ),
    initialLabel: original?.label ?? "",
    initialIcon,
    initialColor:
      original && !original.isDefault ? original.color : ("default" as const),
  };
};
