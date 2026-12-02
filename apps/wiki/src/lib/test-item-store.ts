import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { Option, Schema } from "effect";
import { nextTestItemId, TestItem, type TestItemDraft } from "@/lib/test-items";

type TestItemStore = {
  items: ReadonlyArray<TestItem>;
  comparedIds: ReadonlyArray<number>;
  save: (draft: TestItemDraft, id: number | null) => number;
  remove: (id: number) => void;
  compare: (id: number) => void;
  stopComparing: (id: number) => void;
};

const TEST_ITEMS_STORAGE_KEY = "lootlog-wiki-test-items-v1";

const decodeStoredItems = Schema.decodeUnknownOption(
  Schema.Struct({
    items: Schema.Array(Schema.Unknown),
    comparedIds: Schema.optionalKey(Schema.Array(Schema.Number)),
  }),
);

const isTestItem = Schema.is(TestItem);

export const useTestItemStore = create<TestItemStore>()(
  persist(
    (set, get) => ({
      items: [],
      comparedIds: [],
      save: (draft, id) => {
        const { items } = get();
        const savedId = id ?? nextTestItemId(items, Date.now());

        const item: TestItem = {
          id: savedId,
          name: draft.name.trim(),
          icon: draft.icon.trim(),
          folder: draft.folder.trim(),
          allowNonstandard: draft.allowNonstandard,
          item: {
            ...draft.item,
            bonuses: Object.fromEntries(
              Object.entries(draft.item.bonuses).flatMap(([key, amount]) =>
                amount === undefined ? [] : [[key, amount] as const],
              ),
            ),
          },
          updatedAt: new Date().toISOString(),
        };

        set(({ comparedIds }) => ({
          items: [item, ...items.filter((stored) => stored.id !== savedId)],
          comparedIds: comparedIds.filter((compared) => compared !== savedId),
        }));

        return savedId;
      },
      remove: (id) =>
        set(({ items, comparedIds }) => ({
          items: items.filter((item) => item.id !== id),
          comparedIds: comparedIds.filter((compared) => compared !== id),
        })),
      compare: (id) =>
        set(({ comparedIds }) => ({
          comparedIds: comparedIds.includes(id)
            ? comparedIds
            : [...comparedIds, id],
        })),
      stopComparing: (id) =>
        set(({ comparedIds }) => ({
          comparedIds: comparedIds.filter((compared) => compared !== id),
        })),
    }),
    {
      name: TEST_ITEMS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: ({ items, comparedIds }) => ({ items, comparedIds }),
      merge: (persisted, current) =>
        Option.match(decodeStoredItems(persisted), {
          onNone: () => current,
          onSome: ({ items, comparedIds = [] }) => ({
            ...current,
            items: items.filter(isTestItem),
            comparedIds,
          }),
        }),
    },
  ),
);
