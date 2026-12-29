import { DisplayItemRarity } from "@lootlog/domain/item-rarity";

export const hasLegendaryItem = (
  items: readonly { rarity?: string | null }[],
) => items.some(({ rarity }) => rarity === DisplayItemRarity.LEGENDARY);
