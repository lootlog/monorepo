import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { getCatalogControllerGetItemsQueryOptions } from "@lootlog/client/catalog";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { catalogItemsParams } from "@/hooks/use-catalog-items-by-id";
import { readStoredValue } from "@/hooks/use-shared-stored-state";
import { useTestItems } from "@/hooks/use-test-items";
import {
  encodeEquipmentSet,
  type EquipmentSet,
  equipItem,
  OPPONENT_SET_PARAM,
} from "@lootlog/domain/equipment-set";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import { type TestItem, testItemCatalogItem } from "@/lib/test-items";

export type TestItemEquip = {
  mine: (item: TestItem) => void;
  opponent: (item: TestItem) => Promise<void>;
};

export const useEquipTestItem = (): TestItemEquip => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { equip } = useEquipmentSet();
  const testItems = useTestItems();

  const itemTypesOf = async (set: EquipmentSet) => {
    const params = catalogItemsParams(Object.values(set.items));

    const { hits } =
      params.ids.length === 0
        ? { hits: [] }
        : await queryClient.fetchQuery(
            getCatalogControllerGetItemsQueryOptions(params),
          );

    const types = new Map(
      [...hits, ...testItems.map(testItemCatalogItem)].map((item) => [
        item.id,
        item.type,
      ]),
    );

    return (itemId: number) => types.get(itemId);
  };

  return {
    mine: (item) => {
      equip(testItemCatalogItem(item));
      void navigate({ to: "/set" });
    },
    opponent: async (item) => {
      const opponent = readStoredValue(STORED_OPPONENT);

      const equipped = equipItem(
        opponent,
        testItemCatalogItem(item),
        undefined,
        await itemTypesOf(opponent),
      );

      const search = new URLSearchParams({
        tab: "opponent",
        [OPPONENT_SET_PARAM]: encodeEquipmentSet(equipped),
      });

      void navigate({ href: `/fight?${search}` });
    },
  };
};
