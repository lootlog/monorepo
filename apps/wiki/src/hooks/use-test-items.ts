import { useSyncExternalStore } from "react";
import { useTestItemStore } from "@/lib/test-item-store";
import { matchesAllWords } from "@/lib/highlight-segments";
import { testItemCatalogItem } from "@/lib/test-items";

const NO_TEST_ITEMS = [] as const;

const subscribeToNothing = () => () => {};

export const useAreTestItemsReadable = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

export const useTestItems = () => {
  const isReadable = useAreTestItemsReadable();
  const items = useTestItemStore((state) => state.items);

  return isReadable ? items : NO_TEST_ITEMS;
};

export const useFittingTestItems = ({
  types,
  rarities,
  query,
}: {
  types: ReadonlyArray<string>;
  rarities: ReadonlyArray<string>;
  query: string;
}) =>
  useTestItems()
    .filter(
      (item) =>
        types.includes(item.item.type) &&
        (rarities.length === 0 || rarities.includes(item.item.rarity)) &&
        matchesAllWords(item.name, query),
    )
    .map(testItemCatalogItem);
