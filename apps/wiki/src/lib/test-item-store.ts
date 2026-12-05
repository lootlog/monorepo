import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { Option, Schema } from "effect";
import { nextTestItemId, TestItem, type TestItemDraft } from "@/lib/test-items";

type TestItemStore = {
  items: ReadonlyArray<TestItem>;
  save: (draft: TestItemDraft, id: number | null) => number;
  remove: (id: number) => void;
};

const TEST_ITEMS_STORAGE_KEY = "lootlog-wiki-test-items-v1";

const decodeStoredItems = Schema.decodeUnknownOption(
  Schema.Struct({
    items: Schema.Array(Schema.Unknown),
  }),
);

const isTestItem = Schema.is(TestItem);

export const useTestItemStore = create<TestItemStore>()(
  persist(
    (set, get) => ({
      items: [],
      save: (draft, id) => {
        const { items } = get();
        const savedId = id ?? nextTestItemId(items, Date.now());

        const saved: TestItem = {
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

        const item: TestItem =
          draft.baseId === null ? saved : { ...saved, baseId: draft.baseId };

        set({
          items: [item, ...items.filter((stored) => stored.id !== savedId)],
        });

        return savedId;
      },
      remove: (id) =>
        set(({ items }) => ({
          items: items.filter((item) => item.id !== id),
        })),
    }),
    {
      name: TEST_ITEMS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: ({ items }) => ({ items }),
      merge: (persisted, current) =>
        Option.match(decodeStoredItems(persisted), {
          onNone: () => current,
          onSome: ({ items }) => ({
            ...current,
            items: items.filter(isTestItem),
          }),
        }),
    },
  ),
);
