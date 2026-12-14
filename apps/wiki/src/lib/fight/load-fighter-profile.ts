import type { QueryClient } from "@tanstack/react-query";
import { getCatalogControllerGetItemsQueryOptions } from "@lootlog/client/catalog";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { catalogItemsParams } from "@/hooks/use-catalog-items-by-id";
import { socketItemsQuery } from "@/hooks/use-socket-items";
import { wornItemsOf } from "@/hooks/use-worn-items";
import { loadSkillTree } from "@/lib/skills/skill-tree";
import { setFighterProfile } from "./fighter-profile";

export const loadSetItems = async (
  queryClient: QueryClient,
  set: EquipmentSet,
) => {
  const params = catalogItemsParams(Object.values(set.items));

  const { hits } =
    params.ids.length > 0
      ? await queryClient.fetchQuery(
          getCatalogControllerGetItemsQueryOptions(params),
        )
      : { hits: [] };

  return new Map(hits.map((item) => [item.id, item] as const));
};

export const loadFighterProfile = async (
  queryClient: QueryClient,
  set: EquipmentSet,
) => {
  const [itemsById, { hits: symbols }, tree] = await Promise.all([
    loadSetItems(queryClient, set),
    queryClient.fetchQuery(
      getCatalogControllerGetItemsQueryOptions(socketItemsQuery),
    ),
    set.profession ? loadSkillTree(set.profession) : [],
  ]);

  return setFighterProfile(set, wornItemsOf({ set, itemsById, symbols }), tree);
};
