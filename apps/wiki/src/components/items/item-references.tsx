import { useSession } from "@/hooks/use-session";
import { useTestItems } from "@/hooks/use-test-items";
import { ItemReferencesList } from "./item-references-list";
import { ItemSavedSetReferences } from "./item-saved-set-references";

export function ItemReferences({ itemId }: { itemId: number }) {
  const { session } = useSession();

  const testItems = useTestItems().filter(
    (testItem) => testItem.baseId === itemId,
  );

  return session ? (
    <ItemSavedSetReferences itemId={itemId} testItems={testItems} />
  ) : (
    <ItemReferencesList sets={[]} testItems={testItems} />
  );
}
