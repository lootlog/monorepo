import { ItemTile as SharedItemTile } from "@lootlog/ui/components/item-tile";
import { DisplayItemRarity } from "@lootlog/domain/item-rarity";
import type { Item } from "@/lib/loots/loot-types";
import type { FC } from "react";
import { useItemTileLabels } from "./use-item-tile-labels";

export type ItemTileProps = {
  color?: string;
  item: Pick<Item, "name" | "icon" | "stat" | "type"> & {
    rarity?: DisplayItemRarity | null;
  };
  shareIndex?: number;
  shareNickname?: string;
};

export const ItemTile: FC<ItemTileProps> = ({
  color = "",
  item,
  shareIndex,
  shareNickname,
}) => {
  const labels = useItemTileLabels(item.type);

  return (
    <SharedItemTile
      color={color}
      item={{
        ...item,
        rarity: item.rarity ?? DisplayItemRarity.COMMON,
      }}
      labels={labels}
      shareIndex={shareIndex}
      shareNickname={shareNickname}
    />
  );
};
