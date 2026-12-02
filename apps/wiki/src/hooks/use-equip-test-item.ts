import { useNavigate } from "@tanstack/react-router";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import {
  useSharedStoredState,
  writeStoredValue,
} from "@/hooks/use-shared-stored-state";
import { useSetCatalogItems } from "@/hooks/use-worn-items";
import { equipItem } from "@/lib/equipment-set";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import { type TestItem, testItemCatalogItem } from "@/lib/test-items";

export type TestItemEquip = {
  mine: (item: TestItem) => void;
  opponent: (item: TestItem) => void;
};

export const useEquipTestItem = (): TestItemEquip => {
  const navigate = useNavigate();
  const { equip } = useEquipmentSet();
  const [opponent] = useSharedStoredState(STORED_OPPONENT);
  const { itemsById } = useSetCatalogItems(opponent);

  return {
    mine: (item) => {
      equip(testItemCatalogItem(item));
      void navigate({ to: "/set" });
    },
    opponent: (item) => {
      writeStoredValue(
        STORED_OPPONENT,
        equipItem(
          opponent,
          testItemCatalogItem(item),
          undefined,
          (itemId) => itemsById.get(itemId)?.type,
        ),
      );
      void navigate({ to: "/fight", search: { tab: "opponent" } });
    },
  };
};
