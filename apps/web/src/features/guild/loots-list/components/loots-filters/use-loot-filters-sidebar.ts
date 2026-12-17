import {
  isQuickFilterColor,
  type QuickFilterColor,
} from "./quick-filter-colors";
import { isEqual } from "es-toolkit";
import { useLocalStorage } from "usehooks-ts";
import {
  lootsSearchParams,
  useLootsFilters,
  type LootsFilters,
} from "@/hooks/use-loots-filters";
import {
  isQuickFilterIcon,
  QUICK_FILTER_ICONS,
  type QuickFilterIcon,
} from "./quick-filter-icons";
import { useLootFilterFields } from "./use-loot-filter-fields";

type Conditions = Partial<Omit<LootsFilters, "search">>;

type SavedFilter = {
  id: string;
  label: string;
  icon?: QuickFilterIcon;
  color?: QuickFilterColor;
  filters: Conditions;
};

export const quickFilterConditions = (filters: Conditions): Conditions =>
  Object.fromEntries(
    Object.entries(filters)
      .filter(([key, value]) => key !== "search" && value?.length)
      .map(([key, value]) => [
        key,
        Array.isArray(value) ? [...value].sort() : value,
      ]),
  );

export const useLootFiltersSidebar = () => {
  const { filters, setFilters, hasActiveFilters, clearFilters } =
    useLootsFilters();

  const fields = useLootFilterFields(filters, setFilters);

  const [customFilters, setCustomFilters] = useLocalStorage<SavedFilter[]>(
    "loots-custom-quick-filters",
    [],
  );

  const [order, setOrder] = useLocalStorage<string[]>(
    "loots-quick-filter-order",
    [],
  );

  const ranks = new Map(order.map((id, index) => [id, index]));

  const allQuickFilters = [
    ...fields.defaultQuickFilters,
    ...customFilters.map(({ icon, color, ...filter }) => {
      const iconKey: QuickFilterIcon = isQuickFilterIcon(icon)
        ? icon
        : "bookmark";

      return {
        ...filter,
        isDefault: false as const,
        color: isQuickFilterColor(color) ? color : ("default" as const),
        iconKey,
        icon: QUICK_FILTER_ICONS[iconKey],
      };
    }),
  ].sort(
    (left, right) =>
      (ranks.get(left.id) ?? order.length) -
      (ranks.get(right.id) ?? order.length),
  );

  const moveQuickFilter = (id: string, targetId: string) => {
    const ids = allQuickFilters.map((filter) => filter.id);
    const from = ids.indexOf(id);
    const to = ids.indexOf(targetId);

    if (from < 0 || to < 0 || from === to) return;

    ids.splice(to, 0, ...ids.splice(from, 1));
    setOrder(ids);
  };

  const handleRemoveCustomFilter = (id: string) => {
    setCustomFilters((current) => current.filter((filter) => filter.id !== id));
    setOrder((current) => current.filter((key) => key !== id));
  };

  const saveQuickFilter = (
    id: string | null,
    label: string,
    icon: QuickFilterIcon,
    color: QuickFilterColor,
    conditions: Conditions,
  ) => {
    const next = {
      id: id ?? crypto.randomUUID(),
      label,
      icon,
      color,
      filters: conditions,
    };

    setCustomFilters((current) =>
      id === null
        ? [...current, next]
        : current.map((filter) => (filter.id === id ? next : filter)),
    );
  };

  const selection = quickFilterConditions(filters);

  const isQuickFilterApplied = (conditions: Conditions) =>
    isEqual(quickFilterConditions(conditions), selection);

  const toggleQuickFilter = (conditions: Conditions) => {
    const cleared = { ...lootsSearchParams.read({}), search: filters.search };

    setFilters(
      isQuickFilterApplied(conditions)
        ? cleared
        : { ...cleared, ...conditions },
    );
  };

  return {
    ...fields,
    saveQuickFilter,
    moveQuickFilter,
    allQuickFilters,
    isQuickFilterApplied,
    toggleQuickFilter,
    handleRemoveCustomFilter,
    hasActiveFilters,
    clearFilters,
  };
};
