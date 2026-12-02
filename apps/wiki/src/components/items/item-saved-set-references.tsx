import { useSavedEquipmentSets } from "@/hooks/use-saved-equipment-sets";
import { decodeEquipmentSet } from "@lootlog/domain/equipment-set";
import type { TestItem } from "@/lib/test-items";
import { ItemReferencesList } from "./item-references-list";

export function ItemSavedSetReferences({
  itemId,
  testItems,
}: {
  itemId: number;
  testItems: readonly TestItem[];
}) {
  const { sets } = useSavedEquipmentSets();

  return (
    <ItemReferencesList
      sets={sets.filter((saved) =>
        Object.values(decodeEquipmentSet(saved.code).items).includes(itemId),
      )}
      testItems={testItems}
    />
  );
}
