import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { getCatalogControllerGetItemsQueryOptions } from "@lootlog/client/catalog";
import type { ItemUpgrade } from "@lootlog/domain/item-upgrade";
import { catalogItemsParams } from "@/hooks/use-catalog-items-by-id";
import { useTestItems } from "@/hooks/use-test-items";
import {
  encodeEquipmentSet,
  type EquipmentSet,
  equipItem,
  OPPONENT_SET_PARAM,
} from "@lootlog/domain/equipment-set";
import { testItemCatalogItem } from "@/lib/test-items";

type FightItem = { id: number; type: string | null };

export const useFightWithItem = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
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

  return async ({
    opponent,
    item,
    upgrade,
    side,
  }: {
    opponent: EquipmentSet;
    item: FightItem;
    upgrade?: ItemUpgrade;
    side?: "opponent";
  }) => {
    const equipped = equipItem(
      opponent,
      item,
      upgrade,
      await itemTypesOf(opponent),
    );

    const search = new URLSearchParams({
      [OPPONENT_SET_PARAM]: encodeEquipmentSet(equipped),
    });

    void navigate({
      href: `${side ? `/simulator/${side}` : "/simulator"}?${search}`,
    });
  };
};
