import { useNavigate } from "@tanstack/react-router";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useFightWithItem } from "@/hooks/use-fight-with-item";
import { readStoredValue } from "@/hooks/use-shared-stored-state";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import { type TestItem, testItemCatalogItem } from "@/lib/test-items";

export type TestItemEquip = {
  mine: (item: TestItem) => void;
  opponent: (item: TestItem) => Promise<void>;
};

export const useEquipTestItem = (): TestItemEquip => {
  const navigate = useNavigate();
  const { equip } = useEquipmentSet();
  const fightWithItem = useFightWithItem();

  return {
    mine: (item) => {
      equip(testItemCatalogItem(item));
      void navigate({ to: "/set" });
    },
    opponent: (item) =>
      fightWithItem({
        opponent: readStoredValue(STORED_OPPONENT),
        item: testItemCatalogItem(item),
        side: "opponent",
      }),
  };
};
