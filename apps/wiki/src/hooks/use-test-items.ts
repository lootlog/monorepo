import {
  hasPlatformRole,
  parsePlatformRoles,
} from "@lootlog/schema/platform-roles";
import { useSession } from "@/hooks/use-session";
import { matchesAllWords } from "@/lib/highlight-segments";
import { testItemCatalogItem } from "@/lib/test-items";
import { useTestItemStore } from "@/lib/test-item-store";

export const useTesterAccess = () => {
  const { session, isPending } = useSession();

  return {
    isPending,
    isSignedIn: session !== null,
    canTest:
      session !== null &&
      hasPlatformRole(parsePlatformRoles(session.user.role), "tester"),
  };
};

const NO_TEST_ITEMS = [] as const;

export const useTestItems = () => {
  const { canTest } = useTesterAccess();
  const items = useTestItemStore((state) => state.items);

  return canTest ? items : NO_TEST_ITEMS;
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
