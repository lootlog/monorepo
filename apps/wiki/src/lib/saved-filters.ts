import { Option, Schema } from "effect";
import { useSyncExternalStore } from "react";
import { splitList } from "@/lib/items-search";

export type FilterEntries = Readonly<Record<string, string>>;

const SavedFilter = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  filters: Schema.Record(Schema.String, Schema.String),
});

export type SavedFilter = typeof SavedFilter.Type;

const NO_SAVED_FILTERS: readonly SavedFilter[] = [];

const decodeSavedFilters = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Array(SavedFilter)),
);

const parseSavedFilters = (text: string | null): readonly SavedFilter[] =>
  text === null
    ? NO_SAVED_FILTERS
    : Option.getOrElse(decodeSavedFilters(text), () => NO_SAVED_FILTERS);

export const filterEntriesOf = <
  Search extends Readonly<Record<string, string | number | undefined>>,
>(
  search: Search,
  empty: Search,
): FilterEntries =>
  Object.fromEntries(
    Object.entries(search).flatMap(([key, value]) =>
      key === "query" || value === undefined || value === empty[key]
        ? []
        : [[key, splitList(String(value)).sort().join(",")]],
    ),
  );

export const areFilterEntriesEqual = (
  left: FilterEntries,
  right: FilterEntries,
) => {
  const leftKeys = Object.keys(left);

  return (
    leftKeys.length === Object.keys(right).length &&
    leftKeys.every((key) => left[key] === right[key])
  );
};

export const createSavedFilterStore = (storageKey: string) => {
  const listeners = new Set<() => void>();
  let cachedText: string | null = null;
  let cachedFilters = NO_SAVED_FILTERS;

  const read = () => {
    let text: string | null = null;

    try {
      text = localStorage.getItem(storageKey);
    } catch {}

    if (text !== cachedText) {
      cachedText = text;
      cachedFilters = parseSavedFilters(text);
    }

    return cachedFilters;
  };

  const write = (filters: readonly SavedFilter[]) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(filters));
    } catch {}

    for (const listener of listeners) listener();
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener("storage", listener);

    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  };

  const save = (label: string, filters: FilterEntries) =>
    write([...read(), { id: crypto.randomUUID(), label, filters }]);

  const remove = (id: string) =>
    write(read().filter((filter) => filter.id !== id));

  return { subscribe, read, save, remove };
};

export type SavedFilterStore = ReturnType<typeof createSavedFilterStore>;

export const useSavedFilters = (store: SavedFilterStore) =>
  useSyncExternalStore(store.subscribe, store.read, () => NO_SAVED_FILTERS);
