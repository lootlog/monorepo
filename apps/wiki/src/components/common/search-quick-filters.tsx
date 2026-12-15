import { useState } from "react";
import { QuickFilters } from "@lootlog/ui/components/quick-filters";
import { SaveFilterDialog } from "@lootlog/ui/components/save-filter-dialog";
import { t } from "@/i18n/messages";
import {
  areFilterEntriesEqual,
  type FilterEntries,
  filterEntriesOf,
  type SavedFilterStore,
  useSavedFilters,
} from "@/lib/saved-filters";

type SearchPreset<Search> = {
  id: string;
  label: string;
  search: Partial<Search>;
};

type SearchQuickFiltersProps<Search extends { query: string }> = {
  store: SavedFilterStore;
  presets: readonly SearchPreset<Search>[];
  search: Search;
  empty: Search;
  validate: (raw: FilterEntries) => Search;
  suggestedName: string;
  onApply: (next: Search) => void;
};

export function SearchQuickFilters<Search extends { query: string }>({
  store,
  presets,
  search,
  empty,
  validate,
  suggestedName,
  onApply,
}: SearchQuickFiltersProps<Search>) {
  const savedFilters = useSavedFilters(store);
  const [isSaving, setIsSaving] = useState(false);

  const current = filterEntriesOf(search, empty);

  const searchOf = (filters: FilterEntries): Search => ({
    ...validate(filters),
    query: search.query,
  });

  const isApplied = (filters: FilterEntries) =>
    areFilterEntriesEqual(filterEntriesOf(searchOf(filters), empty), current);

  const toggle = (filters: FilterEntries) =>
    onApply(
      isApplied(filters)
        ? { ...empty, query: search.query }
        : searchOf(filters),
    );

  const filters = [
    ...presets.map((preset) => {
      const entries = filterEntriesOf({ ...empty, ...preset.search }, empty);

      return {
        id: preset.id,
        label: preset.label,
        entries,
        onRemove: undefined,
      };
    }),
    ...savedFilters.map((saved) => ({
      id: saved.id,
      label: saved.label,
      entries: saved.filters,
      onRemove: () => store.remove(saved.id),
    })),
  ];

  const canSave =
    Object.keys(current).length > 0 &&
    !filters.some((filter) => isApplied(filter.entries));

  return (
    <>
      <QuickFilters
        title={t("quickFilters.title")}
        saveLabel={t("quickFilters.save")}
        removeLabel={(label) => t("quickFilters.remove", { label })}
        onSave={canSave ? () => setIsSaving(true) : undefined}
        filters={filters.map(({ id, label, entries, onRemove }) => ({
          id,
          label,
          isApplied: isApplied(entries),
          onToggle: () => toggle(entries),
          onRemove,
        }))}
      />
      <SaveFilterDialog
        open={isSaving}
        onOpenChange={setIsSaving}
        suggestedName={suggestedName}
        labels={{
          title: t("quickFilters.saveDialog.title"),
          name: t("quickFilters.saveDialog.name"),
          namePlaceholder: t("quickFilters.saveDialog.namePlaceholder"),
          cancel: t("quickFilters.saveDialog.cancel"),
          save: t("quickFilters.saveDialog.save"),
        }}
        onSave={(label) => store.save(label, current)}
      />
    </>
  );
}
